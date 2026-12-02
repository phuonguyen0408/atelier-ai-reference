"""Segmentation-free conditioning with opaque, category-specific replacement."""
import base64
import os
import logging
import time as timing
from io import BytesIO
from math import exp
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError
import onnxruntime as ort
from safetensors.torch import load_file
import torch

from .checkpoint import inspect_checkpoint
from .network import TryOnFlow
from .pose import pose_map, pose_points
from .regions import clothing_regions, preserve_region
from .dress import dress_region
from .trousers import leg_gap_reference,validate_leg_gap
from .replacement import replacement_inputs

LABELS = {"tops":1, "bottoms":2, "one-pieces":3}
FORMATS = {"image/png":"PNG","image/jpeg":"JPEG","image/webp":"WEBP"}


def require_image_change(source,result):
    if result.size!=source.size or result.mode!='RGB':
        raise ValueError('Kết quả sai kích thước hoặc định dạng ảnh người.')
    if np.array_equal(np.asarray(source),np.asarray(result)):
        raise ValueError('Model không thay đổi trang phục; không trả ảnh gốc làm kết quả thử đồ.')


def decode_image(data):
    prefix, sep, payload = data.partition(",")
    mime = prefix.removeprefix("data:").removesuffix(";base64")
    if not sep or mime not in FORMATS or prefix != f"data:{mime};base64" or len(payload)>6_666_668:
        raise ValueError("Ảnh cần là PNG, JPEG hoặc WebP, tối đa 5 MB.")
    try:
        raw = base64.b64decode(payload,validate=True)
        if len(raw)>5_000_000: raise ValueError()
        with Image.open(BytesIO(raw)) as img:
            if img.format != FORMATS[mime] or img.width*img.height>20_000_000 or min(img.size)<16:
                raise ValueError()
            image = ImageOps.exif_transpose(img).convert("RGB")
    except (ValueError,OSError,UnidentifiedImageError,Image.DecompressionBombError) as exc:
        raise ValueError("Ảnh không hợp lệ hoặc vượt giới hạn kích thước.") from exc
    image.thumbnail((864,864),Image.Resampling.LANCZOS)
    return image


def letterbox(image, target=(576,864)):
    scale = min(target[0]/image.width,target[1]/image.height)
    size = tuple(max(1,int(n*scale)) for n in image.size)
    inner = image.resize(size,Image.Resampling.NEAREST if image.mode=="L" else Image.Resampling.LANCZOS)
    left,top = ((whole-part)//2 for whole,part in zip(target,size))
    canvas = Image.new(image.mode,target)
    canvas.paste(inner,(left,top))
    return canvas,(left,top,left+size[0],top+size[1])


def condition_tensor(image, pose, device, dtype):
    rgb,crop = letterbox(image)
    gray,_ = letterbox(pose)
    channels = np.dstack((np.asarray(rgb),np.asarray(gray))).copy()
    tensor = torch.from_numpy(channels).permute(2,0,1)[None].to(device,dtype)
    return tensor.div(127.5).sub(1),crop


def sample(model, person, garment, category, steps=30, edit_mask=None):
    # Soft alpha belongs only to the final composition. Reapplying it at every
    # integration step repeatedly injects the original image into the garment.
    if edit_mask is not None:edit_mask=(edit_mask>0).to(person.dtype)
    noise = torch.randn_like(person[:,:3])
    initial_noise = noise.clone() if edit_mask is not None else None
    label = torch.tensor([category],device=noise.device)
    blank_person, blank_garment = torch.zeros_like(person),torch.zeros_like(garment)
    schedule = [i/(i+exp(1.5)*(steps-i)) for i in range(steps+1)]
    for index,(start,end) in enumerate(zip(schedule,schedule[1:])):
        started = timing.monotonic()
        time = noise.new_tensor([start])
        conditional = model(noise,person,garment,label,time)
        if index+1 < steps:
            blank = model(noise,blank_person,blank_garment,label*0,time)
            conditional = blank + 1.5*(conditional-blank)
        noise = noise + (end-start)*conditional
        if edit_mask is not None:
            frozen = (1-end)*initial_noise + end*person[:,:3]
            noise = edit_mask*noise + (1-edit_mask)*frozen
        if noise.device.type == 'mps':
            torch.mps.synchronize()
        logging.getLogger('atelier.vton').info('Inference step %s/%s: %.2fs', index+1, steps, timing.monotonic()-started)
    return noise


class Engine:
    def __init__(self, directory, device):
        root = Path(directory)
        self.model_directory = root
        weights, pose = root/"model.safetensors",root/"dwpose"/"dw-ll_ucoco_384.onnx"
        if not weights.is_file() or not pose.is_file():
            raise FileNotFoundError("Thiếu checkpoint FASHN hoặc DWPose cục bộ.")
        self.device = torch.device(device)
        if self.device.type=="cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA chưa sẵn sàng.")
        if self.device.type=="mps" and not torch.backends.mps.is_available():
            raise RuntimeError("GPU Apple MPS chưa sẵn sàng.")
        self.dtype = torch.bfloat16 if self.device.type=="cuda" and torch.cuda.is_bf16_supported() else torch.float32
        dtype = os.getenv('ATELIER_VTON_DTYPE', '').strip()
        if dtype:
            if dtype not in ('float32', 'bfloat16'):
                raise ValueError('Dtype cần là float32 hoặc bfloat16.')
            self.dtype = getattr(torch, dtype)
        # CPU inference is slow; allow a lower step count for local previews.
        self.steps = int(os.getenv("ATELIER_VTON_STEPS", "30") or 30)
        if not 1 <= self.steps <= 50:
            raise ValueError("Số bước inference cần từ 1 đến 50.")
        inspect_checkpoint(weights,verify_sha=True)
        with torch.device("meta"):
            self.model = TryOnFlow()
        self.model.load_state_dict(load_file(str(weights)),strict=True,assign=True)
        self.model.to(device=self.device,dtype=self.dtype).eval()
        self.pose = ort.InferenceSession(str(pose),providers=["CPUExecutionProvider"])

    @torch.inference_mode()
    def infer_image(self, person, garment, category, mask=None, points=None, timings=None, debug=None, source_mask=None):
        started=timing.monotonic()
        try:reference=leg_gap_reference(person,points) if category=='bottoms' else None
        except ValueError as error:
            if debug:debug('leg-gap-error',{'reason':getattr(error,'reason','INVALID_LEGS'),'detail':str(error),'metrics':getattr(error,'metrics',{}),'images':{'person':person.copy()}})
            raise
        if debug and reference is not None:
            debug('leg-gap-reference',{**reference[3],'images':{'gap-mask':Image.fromarray(reference[0].astype('uint8')*255)}})
        body = pose_map(person,self.pose,points)
        conditioning=person
        support=mask
        if mask is not None:
            if source_mask is None:raise ValueError('Thiếu vùng vải nguồn để thay trang phục an toàn.')
            conditioning,support=replacement_inputs(person,mask,source_mask)
        p,crop = condition_tensor(conditioning,body,self.device,self.dtype)
        g,_ = condition_tensor(garment,Image.new("L",garment.size),self.device,self.dtype)
        edit_mask = None
        if mask is not None:
            region,_ = letterbox(support)
            edit_mask = torch.from_numpy(np.array(region,copy=True))[None,None].to(self.device,self.dtype)/255
        if timings is not None:timings['conditioning_seconds']=round(timing.monotonic()-started,4)
        if debug:
            def rgb(tensor):
                return Image.fromarray(tensor[0,:3].detach().float().clamp(-1,1).add(1).mul(127.5).round().byte().permute(1,2,0).cpu().numpy())
            images={'person':rgb(p),'garment':rgb(g),
                'person-pose':Image.fromarray(p[0,3].detach().float().add(1).mul(127.5).round().byte().cpu().numpy())}
            if edit_mask is not None:images['mask']=Image.fromarray(edit_mask[0,0].detach().float().mul(255).round().byte().cpu().numpy())
            if source_mask is not None:
                images.update({'source-clothing':source_mask,'context-person':conditioning,'composite-alpha':mask,'generation-support':support})
            debug('conditioning',{'category':category,'category_label':LABELS[category],'shape':list(p.shape),'dtype':str(p.dtype),'person_crop':list(crop),'images':images})
        started=timing.monotonic()
        output = sample(self.model,p,g,LABELS[category],steps=self.steps,edit_mask=edit_mask)
        if timings is not None:timings['sampling_seconds']=round(timing.monotonic()-started,4)
        started=timing.monotonic()
        if not torch.isfinite(output).all(): raise RuntimeError("Non-finite inference output")
        pixels = output[0].clamp(-1,1).add(1).mul(127.5).byte().permute(1,2,0).cpu().numpy()
        image=Image.fromarray(pixels).crop(crop)
        if reference is not None:
            try:measured=validate_leg_gap(preserve_region(person,image,mask) if mask is not None else image.resize(person.size),reference)
            except ValueError as error:
                if debug:debug('leg-gap-error',{'reason':getattr(error,'reason','INVALID_LEGS'),'detail':str(error),'metrics':getattr(error,'metrics',{}),'images':{'generated':image}})
                raise
            if debug:debug('leg-gap-validation',measured)
        if timings is not None:timings['postprocessing_seconds']=round(timing.monotonic()-started,4)
        return image

    @torch.inference_mode()
    def generate_outfit(self, person, top=None, bottom=None, order='bottom-top', seed=42, debug=None):
        if top is not None and bottom is None and os.getenv('ATELIER_VTON_TOP_STRATEGY', 'atelier') == 'official':
            from .official_top import OfficialTopAdapter
            if not hasattr(self, '_official_top'):
                self._official_top = OfficialTopAdapter(self.model_directory, self.device, self.dtype)
            result, metadata = self._official_top.generate(person, top, seed, self.steps, debug)
            require_image_change(person, result)
            return {'image': encode_image(result, 'PNG'), 'inference': metadata}
        selected = {slot:image for slot,image in [('top',top),('bottom',bottom)] if image is not None}
        if not selected:
            raise ValueError('Chọn ít nhất một áo hoặc quần.')
        if order not in ('top-bottom','bottom-top'):
            raise ValueError('Thứ tự inference không hợp lệ.')
        started = timing.monotonic()
        before=timing.monotonic()
        try:points = pose_points(person,self.pose,(5,6,11,12,13,14,15,16) if bottom is not None else (5,6,11,12))
        except ValueError as error:
            if debug:debug('pose-error',{'reason':'POSE_DETECTION_FAILED','detail':str(error),
                'seconds':round(timing.monotonic()-before,4),'images':{'person':person.copy()}})
            raise
        preparation={'pose_seconds':round(timing.monotonic()-before,4),'warnings':list(getattr(points,'warnings',()))}
        before=timing.monotonic();diagnostics={} if debug is not None else None;source_masks={}
        try:
            masks = clothing_regions(person.size,points,selected,person,
                source_masks=source_masks,
                **({'diagnostics':diagnostics} if debug is not None else {}))
        except ValueError as error:
            if debug:
                diagnostics.setdefault('images',{})['person']=person.copy()
                debug('segmentation-error',{**diagnostics,'reason':getattr(error,'reason','INVALID_POSE'),
                    'detail':str(error),'seconds':round(timing.monotonic()-before,4),
                    'validation':getattr(error,'metrics',{})})
            raise
        preparation['segmentation_seconds']=round(timing.monotonic()-before,4)
        if debug:
            diagnostics['images']['person']=person.copy()
            debug('regions',{**diagnostics,**preparation,'points':points})
        current = person.copy()
        stages = []
        for slot in order.split('-'):
            if slot not in selected: continue
            torch.manual_seed(seed)
            before = timing.monotonic()
            timings={}
            if debug:debug(slot+'-input',{'images':{'person':current.copy(),'garment':selected[slot].copy(),'mask':masks[slot].copy()}})
            generated = self.infer_image(current,selected[slot],
                'tops' if slot=='top' else 'bottoms',masks[slot],points,timings=timings,
                source_mask=source_masks[slot],
                debug=(lambda event,values,s=slot:debug(s+'-'+event,values)) if debug is not None else None)
            compose_start=timing.monotonic()
            current = preserve_region(current,generated,masks[slot])
            timings['composition_seconds']=round(timing.monotonic()-compose_start,4)
            stages.append({'slot':slot,'seconds':round(timing.monotonic()-before,3),**timings})
            if debug:debug(slot+'-output',{**stages[-1],'images':{'generated':generated,'preserved':current.copy()}})
        require_image_change(person,current)
        before=timing.monotonic();encoded=encode_image(current,'PNG')
        preparation['encoding_seconds']=round(timing.monotonic()-before,4)
        inference={'seconds':round(timing.monotonic()-started,3),
            'stages':stages,'order':'-'.join(stage['slot'] for stage in stages),
            'preservation':'pose-regions-experimental',**preparation}
        if debug:debug('result',{**inference,'images':{'final':current.copy()}})
        return {'image':encoded,'inference':inference}

    @torch.inference_mode()
    def generate_dress(self,person,garment,seed=42,debug=None):
        started=timing.monotonic();before=timing.monotonic()
        points=pose_points(person,self.pose,(5,6,11,12,15,16))
        pose_seconds=timing.monotonic()-before;before=timing.monotonic()
        diagnostics={} if debug else None
        source_masks={}
        mask=dress_region(person,points,diagnostics,source_masks=source_masks)
        segmentation_seconds=timing.monotonic()-before
        if debug:debug('dress-regions',diagnostics)
        torch.manual_seed(seed);timings={}
        stage_started=timing.monotonic()
        generated=self.infer_image(person,garment,'one-pieces',mask,points,timings=timings,debug=debug,source_mask=source_masks['dress'])
        before=timing.monotonic();result=preserve_region(person,generated,mask)
        timings['composition_seconds']=round(timing.monotonic()-before,4)
        stage_seconds=round(timing.monotonic()-stage_started,3)
        require_image_change(person,result)
        before=timing.monotonic();encoded=encode_image(result,'PNG')
        inference={'seconds':round(timing.monotonic()-started,3),'warnings':list(getattr(points,'warnings',())), 'pose_seconds':round(pose_seconds,4),
            'segmentation_seconds':round(segmentation_seconds,4),'encoding_seconds':round(timing.monotonic()-before,4),
            'stages':[{'slot':'dress','seconds':stage_seconds,**timings}],'category':'one-pieces','preservation':'dress-region-experimental'}
        if debug:debug('dress-result',{**inference,'images':{'generated':generated,'final':result}})
        return {'image':encoded,'inference':inference}

    @torch.inference_mode()
    def generate(self, person, garment, category):
        if category in ('tops','bottoms'):
            return self.generate_outfit(person,**{'top' if category=='tops' else 'bottom':garment})['image']
        if category=='one-pieces':return self.generate_dress(person,garment)['image']
        raise ValueError('Danh mục trang phục không hợp lệ.')


def encode_image(image, format='PNG'):
    buffer = BytesIO()
    image.save(buffer,format=format,**({'quality':94} if format=='JPEG' else {}))
    return 'data:image/'+('jpeg' if format=='JPEG' else 'png')+';base64,'+base64.b64encode(buffer.getvalue()).decode('ascii')
