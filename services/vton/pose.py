"""Estimate a single centered subject with a local DWPose SimCC ONNX model."""
import numpy as np
from PIL import Image, ImageDraw

# COCO whole-body indices. 133 denotes the shoulder midpoint computed below.
LIMBS = [(133,6),(133,5),(6,8),(8,10),(5,7),(7,9),(133,12),(12,14),
         (14,16),(133,11),(11,13),(13,15),(133,0),(0,2),(2,4),(0,1),(1,3)]


def pose_map(image, session):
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
    if len(score) != 133 or sum(score[:17] > .3) < 5:
        raise ValueError("Không nhận diện đủ khớp. Chọn ảnh một người đứng giữa khung.")
    points = [tuple(map(int, pair)) if s>.3 else None for pair,s in zip(xy,score)]
    points.append(tuple(map(int, xy[[5,6]].mean(0))) if points[5] and points[6] else None)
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
