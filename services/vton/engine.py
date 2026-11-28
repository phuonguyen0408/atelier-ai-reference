"""Local-only, segmentation-free inference for a single person and a flat-lay garment."""
import base64
import os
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
from .pose import pose_map

LABELS = {"tops":1, "bottoms":2, "one-pieces":3}
FORMATS = {"image/png":"PNG","image/jpeg":"JPEG","image/webp":"WEBP"}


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


def sample(model, person, garment, category, steps=30):
    noise = torch.randn_like(person[:,:3])
    label = torch.tensor([category],device=noise.device)
    blank_person, blank_garment = torch.zeros_like(person),torch.zeros_like(garment)
    schedule = [i/(i+exp(1.5)*(steps-i)) for i in range(steps+1)]
    for index,(start,end) in enumerate(zip(schedule,schedule[1:])):
        time = noise.new_tensor([start])
        conditional = model(noise,person,garment,label,time)
        if index+1 < steps:
            blank = model(noise,blank_person,blank_garment,label*0,time)
            conditional = blank + 1.5*(conditional-blank)
        noise = noise + (end-start)*conditional
    return noise


class Engine:
    def __init__(self, directory, device):
        root = Path(directory)
        weights, pose = root/"model.safetensors",root/"dwpose"/"dw-ll_ucoco_384.onnx"
        if not weights.is_file() or not pose.is_file():
            raise FileNotFoundError("Thiếu checkpoint FASHN hoặc DWPose cục bộ.")
        self.device = torch.device(device)
        if self.device.type=="cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA chưa sẵn sàng.")
        self.dtype = torch.bfloat16 if self.device.type=="cuda" and torch.cuda.is_bf16_supported() else torch.float32
        # CPU inference is slow; allow a lower step count for local previews.
        self.steps = max(1, int(os.getenv("ATELIER_VTON_STEPS", "30") or 30))
        inspect_checkpoint(weights,verify_sha=True)
        with torch.device("meta"):
            self.model = TryOnFlow()
        self.model.load_state_dict(load_file(str(weights)),strict=True,assign=True)
        self.model.to(device=self.device,dtype=self.dtype).eval()
        self.pose = ort.InferenceSession(str(pose),providers=["CPUExecutionProvider"])

    @torch.inference_mode()
    def generate(self, person, garment, category):
        body = pose_map(person,self.pose)
        p,crop = condition_tensor(person,body,self.device,self.dtype)
        g,_ = condition_tensor(garment,Image.new("L",garment.size),self.device,self.dtype)
        output = sample(self.model,p,g,LABELS[category],steps=self.steps)
        if not torch.isfinite(output).all(): raise RuntimeError("Non-finite inference output")
        pixels = output[0].clamp(-1,1).add(1).mul(127.5).byte().permute(1,2,0).cpu().numpy()
        image = Image.fromarray(pixels).crop(crop)
        buffer = BytesIO()
        image.save(buffer,format="JPEG",quality=94)
        return "data:image/jpeg;base64,"+base64.b64encode(buffer.getvalue()).decode("ascii")
