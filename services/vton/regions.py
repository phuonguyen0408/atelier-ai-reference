"""Conservative pose regions, not a semantic garment/hair segmenter.

Masks follow torso and limbs, never split the whole photograph into halves.
Pixels outside the chosen region remain the normalized source pixels. Long hair,
loose garments, skirts and crossed limbs require further segmentation validation.
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter
from .region_geometry import RegionError, waist_position, joint_ownership, validate_foreground
from .replacement import opaque_clothing_region

JOINT_NAMES={5:'vai trái',6:'vai phải',7:'khuỷu tay trái',8:'khuỷu tay phải',9:'cổ tay trái',10:'cổ tay phải',
    11:'hông trái',12:'hông phải',13:'đầu gối trái',14:'đầu gối phải',15:'cổ chân trái',16:'cổ chân phải'}


def clothing_regions(size, points, slots, image=None, diagnostics=None, source_masks=None):
    required = {5,6,11,12}
    if 'bottom' in slots:
        required |= {13,14,15,16}
    if any(points[i] is None for i in required):
        missing=', '.join(JOINT_NAMES[i] for i in sorted(required) if points[i] is None)
        raise RegionError('POSE_LANDMARKS_MISSING','Chưa có đủ mốc cơ thể trên ảnh người: thiếu '+missing+'. '
            'Chưa tạo mask hoặc chạy inference. Chọn ảnh thấy rõ các vùng này; không cần thay ảnh sản phẩm.')
    outside=[i for i in sorted(required) if not (0<=points[i][0]<size[0] and 0<=points[i][1]<size[1])]
    if outside:
        raise RegionError('POSE_LANDMARKS_OUTSIDE_IMAGE',
            'Ảnh người đang cắt mất vùng '+', '.join(JOINT_NAMES[i] for i in outside)+'. '
            'Chưa xác định đủ vùng cần thử nên chưa chạy xử lý ảnh.',{'joint_ids':outside})
    p = np.array([point if point is not None else (0,0) for point in points], dtype=float)
    shoulders = (p[5]+p[6])/2
    hips = (p[11]+p[12])/2
    torso = np.linalg.norm(hips-shoulders)
    width = np.linalg.norm(p[5]-p[6])
    if torso < 20 or width < 15 or hips[1] <= shoulders[1]:
        raise ValueError('Chọn ảnh một người đứng thẳng, nhìn chính diện.')
    # A personalized waist line along the torso, not the image midpoint.
    waist,waist_info = waist_position(image,shoulders,hips,width)
    axis_y = (hips-shoulders)/torso
    # A hand over the waist removes the visual boundary needed by both slots.
    for wrist in ((9,10) if len(slots)>1 else ()):
        if points[wrist] is None:continue
        relative=p[wrist]-waist
        if abs(np.dot(relative,axis_y))<torso*.08 and np.linalg.norm(relative)<width*.40:
            raise RegionError('WAIST_OCCLUDED_BY_HAND',
                'Cổ tay/bàn tay đang nằm trên vùng eo của ảnh người, nên chưa xác định được ranh giới áo–quần. '
                'Chọn ảnh tay không che eo; không cần đổi ảnh sản phẩm.')
    axis = (p[6]-p[5])/width
    waist_width = max(np.linalg.norm(p[11]-p[12])*.65, width*.48)
    left, right = waist-axis*waist_width, waist+axis*waist_width
    masks = {slot:Image.new('L',size) for slot in ('top','bottom')}

    def capsule(draw, a, b, radius, value=255):
        a,b = tuple(a),tuple(b)
        draw.line((a,b),fill=value,width=max(1,int(radius*2)))
        for x,y in (a,b):
            draw.ellipse((x-radius,y-radius,x+radius,y+radius),fill=value)

    top = ImageDraw.Draw(masks['top'])
    # Neckline, shoulders, torso and sleeves; no whole-image rectangular patch.
    top.polygon([tuple(p[5]-axis*width*.20-axis_y*width*.08),
                 tuple(shoulders-axis*width*.22-axis_y*width*.33),
                 tuple(shoulders+axis*width*.22-axis_y*width*.33),
                 tuple(p[6]+axis*width*.20-axis_y*width*.08),tuple(right),tuple(left)],fill=255)
    for shoulder,elbow,wrist in ((5,7,9),(6,8,10)):
        if points[shoulder] is not None and points[elbow] is not None:
            capsule(top,p[shoulder],p[elbow],width*.28)
        if points[elbow] is not None and points[wrist] is not None:
            capsule(top,p[elbow],p[wrist],width*.18)
    bottom = ImageDraw.Draw(masks['bottom'])
    bottom.polygon([tuple(left),tuple(right),tuple(p[12]+axis*width*.13),
                    tuple(p[11]-axis*width*.13)],fill=255)
    for hip,knee,ankle in ((11,13,15),(12,14,16)):
        if points[knee] is not None and points[ankle] is not None:
            capsule(bottom,p[hip],p[knee],width*.25)
            capsule(bottom,p[knee],p[ankle],width*.19)

    # Keep upper and lower regions disjoint even for the second outfit pass.
    yy,xx = np.mgrid[:size[1],:size[0]]
    below = ((xx-waist[0])*axis_y[0]+(yy-waist[1])*axis_y[1]) >= 0
    upper = np.asarray(masks['top']).copy(); lower = np.asarray(masks['bottom']).copy()
    lower[~below] = 0
    # Sleeves may extend below the waist beside the trousers, but never edit
    # the protected lower-garment region in a top-only pass.
    upper[lower>0] = 0
    if image is not None:
        source_top,source_bottom = appearance_clothing(image,p,width,torso,shoulders,hips)
        raw_top,raw_bottom=source_top.copy(),source_bottom.copy()
        overlap=np.count_nonzero(source_top & source_bottom)
        overlap_ratio=float(overlap/max(1,min(np.count_nonzero(source_top),np.count_nonzero(source_bottom))))
        if diagnostics is not None:
            diagnostics.update({'image_size':list(size),'shoulders':shoulders.tolist(),'hips':hips.tolist(),
                'waist':waist.tolist(),'waist_detection':waist_info,'raw_overlap_ratio':overlap_ratio,
                'images':{'raw-top':Image.fromarray(raw_top.astype('uint8')*255),
                          'raw-bottom':Image.fromarray(raw_bottom.astype('uint8')*255),
                          'raw-overlap':Image.fromarray((raw_top&raw_bottom).astype('uint8')*255)}})
        foreground_validation=validate_foreground(raw_top,raw_bottom,upper,lower,width)
        if diagnostics is not None:diagnostics.update(foreground_validation)
        needs_joint=overlap_ratio>.08 or any(np.count_nonzero(source)<width*width*.18
            for slot,source in [('top',source_top),('bottom',source_bottom)] if slot in slots)
        if needs_joint:
            source_top,source_bottom,joint,seed_top,seed_bottom=joint_ownership(raw_top,raw_bottom,
                upper,lower,p,width,shoulders,hips,waist,slots)
            if diagnostics is not None:
                diagnostics.update(joint)
                diagnostics['images'].update({'top-seeds':Image.fromarray(seed_top),'bottom-seeds':Image.fromarray(seed_bottom)})
        elif diagnostics is not None:diagnostics['method']='appearance_with_anatomical_validation'
        for slot,source in [('top',source_top),('bottom',source_bottom)]:
            if slot in slots and np.count_nonzero(source)<width*width*.18:
                raise RegionError('INSUFFICIENT_'+slot.upper()+'_MASK',
                    'Vùng '+('áo' if slot=='top' else 'quần')+' xác định được trên ảnh người quá nhỏ so với cơ thể. '
                    'Kiểm tra vùng này có bị cắt hoặc che khuất ở mục “Ảnh của bạn”; không cần tải lại ảnh sản phẩm.')
        if np.count_nonzero(source_top&source_bottom)>min(source_top.sum(),source_bottom.sum())*.08:
            raise RegionError('RESOLVED_MASK_OVERLAP','Phân vùng áo và quần sau khi áp ràng buộc cơ thể vẫn giao nhau quá mức. Chưa chạy inference; không cần tải lại ảnh sản phẩm.')
        # Include every detected original cloth pixel (crotch, pockets and belt),
        # while the unselected garment is a hard exclusion, not a waist guess.
        source_top[source_bottom & below]=False
        source_bottom[source_top]=False
        kernel=np.ones((9,9),np.uint8)
        upper=np.maximum(upper,cv2.dilate(source_top.astype(np.uint8)*255,kernel))
        lower=np.maximum(lower,cv2.dilate(source_bottom.astype(np.uint8)*255,kernel))
        upper[source_bottom]=0;lower[source_top]=0
        common=(upper>0)&(lower>0)
        upper[common&below]=0;lower[common&~below]=0
    masks = {'top':Image.fromarray(upper), 'bottom':Image.fromarray(lower)}

    protected=protected_regions(size,points,width)
    protected = np.asarray(protected)>0
    if source_masks is not None and image is None:
        raise ValueError('Cần ảnh người để nhận diện vải nguồn.')
    for slot,mask in masks.items():
        raw = np.asarray(mask).copy(); raw[protected]=0
        # Feather inward only: zero pixels never become editable through blur.
        blurred = np.asarray(Image.fromarray(raw).filter(ImageFilter.GaussianBlur(2)))
        alpha = np.minimum(raw,blurred)
        if image is not None:
            # Do not blend old cloth back into its own hem/pocket boundaries.
            alpha[(source_top if slot=='top' else source_bottom)&~protected]=255
            refined,source_image=opaque_clothing_region(Image.fromarray(alpha),
                Image.fromarray(((source_top if slot=='top' else source_bottom)&~protected).astype('uint8')*255))
            alpha=np.array(refined)
            if source_masks is not None and slot in slots:
                source_masks[slot]=source_image
        masks[slot] = Image.fromarray(alpha)
    if diagnostics is not None:
        for slot,mask in masks.items():diagnostics['images'][slot+'-mask']=mask.copy()
        if source_masks is not None:
            for slot,source in source_masks.items():diagnostics['images'][slot+'-source-clothing']=source.copy()
        diagnostics['images']['resolved-overlap']=Image.fromarray(((np.array(masks['top'])>0)&(np.array(masks['bottom'])>0)).astype('uint8')*255)
        diagnostics['images']['protected']=Image.fromarray(protected.astype('uint8')*255)
        diagnostics['resolved_overlap_area']=int(np.count_nonzero((np.array(masks['top'])>0)&(np.array(masks['bottom'])>0)))
    return {slot:masks[slot] for slot in slots}


def appearance_clothing(image,p,width,torso,shoulders,hips):
    """Pose-seeded GrabCut; no neural parser or new pretrained checkpoint.

    This estimates appearance regions, not semantic labels. Ambiguous clothing
    remains an explicit limitation; users are never promised perfect masks.
    """
    rgb=np.array(image.convert('RGB'))
    # GrabCut's GMM initialization can stall on a single-valued image. There
    # is no foreground evidence to segment; this is not a garment-color test.
    if np.all(rgb==rgb[0,0]):
        raise RegionError('NO_IMAGE_DETAIL',
            'Ảnh người chỉ có một màu đồng nhất, không có biên hoặc chi tiết để phân vùng vải. '
            'Chưa chạy inference; hãy kiểm tra lại file ảnh người được tải lên.')
    height,cols=rgb.shape[:2]
    result=[]
    cv2.setRNGSeed(42)
    for slot in ('top','bottom'):
        mask=np.zeros((height,cols),np.uint8)
        if slot=='top':
            x0,x1=shoulders[0]-width*1.1,shoulders[0]+width*1.1
            y0,y1=shoulders[1]-width*.5,hips[1]+torso*.15
            seeds=[shoulders+(hips-shoulders)*t for t in (.25,.4,.55)]
        else:
            x0,x1=hips[0]-width*.8,hips[0]+width*.8
            end=max(p[15,1],p[16,1])
            y0,y1=shoulders[1]+torso*.60,(end+width*.18 if end>hips[1] else height)
            if p[13,1]>hips[1] and p[14,1]>hips[1]:
                seeds=[hips+(p[13]+p[14]-2*hips)*.12]
            else:
                # Top-only photos may show the waist but no knees. Never use
                # missing (zero) knee coordinates as an upper-body cloth seed.
                seeds=[np.array([hips[0],min(height-4,hips[1]+width*.12)])]
            for a,b in ((11,13),(12,14),(13,15),(14,16)):
                if p[a,1]>0 and p[b,1]>0:seeds.append((p[a]+p[b])/2)
        x0,x1=max(0,int(x0)),min(cols,int(x1));y0,y1=max(0,int(y0)),min(height,int(y1))
        if x1<=x0 or y1<=y0:
            result.append(np.zeros((height,cols),bool));continue
        mask[y0:y1,x0:x1]=cv2.GC_PR_BGD
        # Central seeds avoid initializing bare arms/background as clothing.
        radius=max(2,int(width*.035))
        for point in seeds:
            x,y=map(int,point)
            if x0+radius<=x<x1-radius and y0+radius<=y<y1-radius:
                cv2.circle(mask,(x,y),radius*3,cv2.GC_PR_FGD,-1)
                cv2.circle(mask,(x,y),radius,cv2.GC_FGD,-1)
        if not np.any(mask==cv2.GC_FGD):
            result.append(np.zeros((height,cols),bool));continue
        try:
            initial=mask.copy()
            for attempt in range(2):
                cv2.grabCut(rgb,mask,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK)
                area=np.count_nonzero((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD))
                if slot!='top' or area>=width*width*.18 or attempt==1:break
                # A tightly cropped upper-body photo has a different background
                # palette. Retry a failed tiny segmentation with a central
                # torso prior; full-body masks that already converged are kept.
                mask=initial.copy()
                cv2.rectangle(mask,(int(shoulders[0]-width*.34),int(shoulders[1]+width*.05)),
                    (int(shoulders[0]+width*.34),int(shoulders[1]+torso*.65)),cv2.GC_PR_FGD,-1)
                mask[initial==cv2.GC_FGD]=cv2.GC_FGD
        except cv2.error as error:
            raise ValueError('Chưa phân vùng được vải từ ảnh. Hãy chọn ảnh rõ, đủ sáng.') from error
        result.append((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD))
    return refine_cloth_edges(rgb,*result)


def refine_cloth_edges(rgb,top,bottom):
    """Assign antialiased cloth-edge colors using nearby cloth palettes.

    GrabCut can leave a few mixed edge pixels unassigned. Restrict correction
    to a three-pixel band and a close, unambiguous appearance match; never
    replace these pixels with a straight geometric waist boundary.
    """
    if not np.any(top) or not np.any(bottom):return top,bottom
    band=(cv2.dilate((top|bottom).astype(np.uint8),np.ones((7,7),np.uint8))>0)&~(top|bottom)
    ys,xs=np.nonzero(band)
    palettes=[]
    for cloth in (top,bottom):
        colors=rgb[cloth].astype(np.float32)
        palettes.append(colors[::max(1,len(colors)//512)][:512])
    for start in range(0,len(ys),256):
        y,x=ys[start:start+256],xs[start:start+256]
        colors=rgb[y,x].astype(np.float32)
        distances=[np.square(colors[:,None,:]-palette[None,:,:]).sum(-1).min(-1) for palette in palettes]
        close=(np.minimum(*distances)<25**2)&(np.abs(distances[0]-distances[1])>16)
        upper=close&(distances[0]<distances[1]);lower=close&(distances[1]<distances[0])
        top[y[upper],x[upper]]=True;bottom[y[lower],x[lower]]=True
    return top,bottom


def preserve_region(original, generated, mask):
    return Image.composite(generated.resize(original.size,Image.Resampling.LANCZOS),original,mask)


def protected_regions(size,points,width):
    p=np.array([v if v else (0,0) for v in points],float)
    protected = Image.new('L',size)
    protect = ImageDraw.Draw(protected)
    face = [points[i] for i in range(23,91) if points[i] is not None]
    if len(face)>8:
        x,y = zip(*face); margin=width*.10
        protect.ellipse((min(x)-margin,min(y)-margin*2,max(x)+margin,max(y)+margin*.5),fill=255)
    elif points[0] is not None:
        x,y=p[0];r=width*.32
        protect.ellipse((x-r,y-r*1.4,x+r,y+r*.8),fill=255)
    for wrist in (9,10):
        if points[wrist] is not None:
            x,y=p[wrist];r=width*.11
            protect.ellipse((x-r,y-r,x+r,y+r),fill=255)
    for start in (91,112):
        hand=[points[i] for i in range(start,start+21) if points[i] is not None]
        if len(hand)>=6:
            hull=cv2.convexHull(np.array(hand,np.int32)).reshape(-1,2)
            protect.polygon([tuple(v) for v in hull],fill=255)
    return protected
