"""Independent one-piece edit region: one garment, one inference pass."""
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from .regions import JOINT_NAMES,protected_regions,appearance_clothing
from .region_geometry import RegionError,validate_foreground
from .replacement import opaque_clothing_region


def dress_region(image,points,diagnostics=None,source_masks=None):
    required=(5,6,11,12,15,16)
    missing=[JOINT_NAMES[i] for i in required if points[i] is None]
    if missing:
        raise RegionError('DRESS_POSE_INCOMPLETE','Thử đầm cần ảnh toàn thân: thiếu '+', '.join(missing)+'.')
    if any(not(0<=points[i][0]<image.width and 0<=points[i][1]<image.height) for i in required):
        raise RegionError('DRESS_BODY_CROPPED','Ảnh người bị cắt vùng cơ thể cần thay đầm; cần thấy vai, hông và cổ chân.')
    p=np.array([v if v else (0,0) for v in points],float)
    width=np.linalg.norm(p[5]-p[6]);shoulders=(p[5]+p[6])/2;hips=(p[11]+p[12])/2
    if width<15 or hips[1]-shoulders[1]<20:
        raise RegionError('DRESS_POSE_INVALID','Chưa xác định được thân người chính diện để thử đầm.')
    left,right=sorted((p[5,0],p[6,0]))
    # Ankle joints lie above the actual trouser cuff. Cover the old cuff while
    # protecting the shoes separately; stopping at the joint leaves old jeans.
    hem=min(image.height-1,max(p[15,1],p[16,1])+width*.20)
    center=(p[15,0]+p[16,0])/2
    raw=Image.new('L',image.size);draw=ImageDraw.Draw(raw)
    # A full garment silhouette may bridge the legs, unlike trousers. Do not
    # run tops/bottoms ownership or trouser-gap constraints on one-pieces.
    draw.polygon([(left-width*.20,shoulders[1]),(shoulders[0]-width*.22,shoulders[1]-width*.33),
        (shoulders[0]+width*.22,shoulders[1]-width*.33),(right+width*.20,shoulders[1]),
        (hips[0]+width*.70,hips[1]),(center+width*.85,hem),(center-width*.85,hem),
        (hips[0]-width*.70,hips[1])],fill=255)
    for a,b in ((5,7),(7,9),(6,8),(8,10)):
        if points[a] is None or points[b] is None:continue
        r=width*(.28 if a in (5,6) else .18)
        draw.line([tuple(p[a]),tuple(p[b])],fill=255,width=max(1,int(r*2)))
        for x,y in (p[a],p[b]):draw.ellipse((x-r,y-r,x+r,y+r),fill=255)
    # Whole-body wrist estimates can sit on the hip/skort. When detailed hand
    # landmarks exist, their hull already protects the hand; a coarse wrist
    # disk would additionally freeze unrelated fabric through sampling/blending.
    protection_points=list(points)
    for wrist,start in ((9,91),(10,112)):
        if sum(point is not None for point in points[start:start+21])>=6:
            protection_points[wrist]=None
    protected=protected_regions(image.size,protection_points,width)
    feet=ImageDraw.Draw(protected)
    for indices in ((17,18,19),(20,21,22)):
        foot=[p[i] for i in indices if points[i] is not None]
        if len(foot)==3:
            xs,ys=np.array(foot).T
            feet.rectangle((min(xs)-width*.10,min(ys),max(xs)+width*.10,max(ys)+width*.14),fill=255)
    # Detect the SOURCE outfit as one union. This is not two generation passes
    # and does not apply tops/bottoms ownership or a trouser-gap constraint.
    source_top,source_bottom=appearance_clothing(image,p,width,np.linalg.norm(hips-shoulders),shoulders,hips)
    array=np.array(raw)
    validation=validate_foreground(source_top,source_bottom,array,array,width)
    source=(source_top|source_bottom)&(np.array(protected)==0)
    if np.count_nonzero(source)<width*width*.36:
        raise RegionError('DRESS_SOURCE_CLOTHING_UNCERTAIN','Chưa nhận diện đủ vải nguồn để thay cả bộ bằng đầm. Chọn ảnh người rõ và đủ sáng.')
    # Expand only to the detected old fabric, not a larger torso/leg rectangle.
    array[source]=255;array[np.array(protected)>0]=0
    alpha=np.minimum(array,np.array(Image.fromarray(array).filter(ImageFilter.GaussianBlur(2))))
    # Feather only the surrounding workspace. No old cloth may be blended back.
    alpha[source]=255
    mask,source_image=opaque_clothing_region(Image.fromarray(alpha),Image.fromarray(source.astype('uint8')*255))
    if source_masks is not None:source_masks['dress']=source_image
    if diagnostics is not None:
        diagnostics.update({'category':'one-pieces','points':points,'source_detection':'pose-seeded-appearance-union',
            **validation,'images':{'person':image.copy(),'dress-mask':mask,'protected':protected,
                'dress-detected-clothing':Image.fromarray(source.astype('uint8')*255),'dress-source-clothing':source_image}})
    return mask
