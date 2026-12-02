"""Estimate a single centered subject with a local DWPose SimCC ONNX model."""
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

# COCO whole-body indices. 133 denotes the shoulder midpoint computed below.
LIMBS = [(133,6),(133,5),(6,8),(8,10),(5,7),(7,9),(133,12),(12,14),
         (14,16),(133,11),(11,13),(13,15),(133,0),(0,2),(2,4),(0,1),(1,3)]


def _detect(image, session):
    source = session.get_inputs()[0]
    height, width = source.shape[-2:]
    scale = max(image.width / width, image.height / height) * 1.25
    origin = ((image.width - width * scale)/2, (image.height - height * scale)/2)
    framed = image.transform((width, height), Image.Transform.AFFINE,
                             (scale, 0, origin[0], 0, scale, origin[1]), Image.Resampling.BILINEAR)
    bgr = np.asarray(framed, dtype=np.float32)[..., ::-1]
    normalized = (bgr - [123.675,116.28,103.53]) / [58.395,57.12,57.375]
    hx, hy = session.run(None, {source.name:normalized.transpose(2,0,1)[None].astype('float32')})
    xy = np.stack((hx[0].argmax(-1), hy[0].argmax(-1)), axis=1) * scale / 2 + origin
    score = np.minimum(hx[0].max(-1), hy[0].max(-1))
    if len(score) != 133 or not np.isfinite(xy).all() or not np.isfinite(score).all():
        raise ValueError('Kết quả nhận diện cơ thể không hợp lệ.')
    return xy,score


class PosePoints(list):
    warnings = ()


def pose_points(image, session, required=(5,6,11,12)):
    candidates=[_detect(image,session)]
    def usable(candidate, threshold):
        xy,score=candidate
        return [i for i in required if score[i]>threshold and 0<=xy[i,0]<image.width and 0<=xy[i,1]<image.height]
    retry=len(usable(candidates[0],.3))<len(required) or any(candidates[0][1][i]<=.3 for i in range(5,11))
    if retry:
        # Geometry stays identical; only the detector sees the enhanced image.
        enhanced=ImageEnhance.Contrast(image).enhance(1.08).filter(ImageFilter.UnsharpMask(radius=1,percent=80,threshold=3))
        candidates.append(_detect(enhanced,session))
    # Select one coherent detection, never stitch or invent missing joints.
    xy,score=max(candidates,key=lambda c:(len(usable(c,.2))==len(required),len(usable(c,.3)),len(usable(c,.2)),float(np.mean(c[1][list(required)]))))
    points=PosePoints(tuple(map(int,pair)) if s>(.2 if 5<=i<=16 else .3) and 0<=pair[0]<image.width and 0<=pair[1]<image.height else None
        for i,(pair,s) in enumerate(zip(xy,score)))
    missing=[i for i in required if points[i] is None]
    if missing:
        from .regions import JOINT_NAMES
        raise ValueError('Không nhận diện đủ vùng cần thử sau khi kiểm tra ảnh: thiếu hoặc bị cắt '+
            ', '.join(JOINT_NAMES[i] for i in missing)+'. Hãy chọn ảnh thấy rõ các vùng này.')
    points.append(tuple(map(int,(xy[5]+xy[6])/2)) if points[5] and points[6] else None)
    raised=any(points[w] is not None and points[w][1]<min(points[5][1],points[6][1]) for w in (9,10))
    if retry or raised or any(.2<score[i]<=.3 for i in range(5,17)) or any(points[i] is None for i in range(5,11)):
        points.warnings=('Ảnh có vùng cơ thể khó nhận diện hoặc bị che; kết quả thử đồ có thể kém chính xác ở biên và tay.',)
    return points


def pose_map(image, session, points=None):
    points = pose_points(image, session) if points is None else points
    canvas = Image.new("L", image.size)
    draw = ImageDraw.Draw(canvas)
    def dot(point, radius, value):
        x,y = point
        draw.ellipse((x-radius,y-radius,x+radius,y+radius),fill=value)
    colors = {}
    for i,(a,b) in enumerate(LIMBS):
        shade = int(20+220*i/17)
        for key in (a,b):
            colors.setdefault(key, min(255,int(shade*1.3)))
        if points[a] and points[b]:
            draw.line((points[a],points[b]),fill=int(shade*.6),width=7)
    for i,shade in colors.items():
        if points[i]: dot(points[i],4,shade)
    for p in points[23:91]:
        if p: dot(p,3,200)
    for start in (91,112):
        for finger in range(5):
            chain = [start]+list(range(start+1+4*finger,start+5+4*finger))
            for j,(a,b) in enumerate(zip(chain,chain[1:])):
                if points[a] and points[b]:
                    draw.line((points[a],points[b]), fill=int(160+60*(4*finger+j)/19),width=2)
        for p in points[start:start+21]:
            if p: dot(p,4,240)
    return canvas
