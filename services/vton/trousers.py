"""Conservative visible-leg-gap check, not a semantic garment classifier.

No edits or painting: uncertain geometry is rejected rather than called pants.
Color evidence concerns the scene background, never top/bottom contrast.
"""
import numpy as np
from PIL import Image
from .region_geometry import RegionError


def leg_gap_reference(person,points):
    if any(points[i] is None for i in (13,14,15,16)):
        raise RegionError('TROUSER_LEGS_MISSING','Chưa thấy đủ hai đầu gối và cổ chân để xác nhận hai ống quần.')
    p=np.array(points[13:17],float);a,b,c,d=p
    start=int(max(a[1],b[1])+.25*(min(c[1],d[1])-max(a[1],b[1])))
    end=int(min(c[1],d[1])-.12*(min(c[1],d[1])-max(a[1],b[1])))
    if end-start<10:
        raise RegionError('TROUSER_LEGS_TOO_SMALL','Vùng hai cẳng chân quá nhỏ hoặc bị cắt để kiểm tra cấu trúc quần.')
    rgb=np.array(person).astype(float);h,w=rgb.shape[:2]
    mask=np.zeros((h,w),bool);rows=[]
    for y in range(max(0,start),min(h,end)):
        xs=[x0+(x1-x0)*(y-y0)/max(1,y1-y0) for (x0,y0),(x1,y1) in ((a,c),(b,d))]
        left,right=sorted(xs);center=(left+right)/2;radius=(right-left)*.10
        if radius<2:continue
        lo,hi=max(0,int(center-radius)),min(w,int(center+radius)+1)
        mask[y,lo:hi]=True;rows.append(y)
    edge=max(2,int(w*.04));edges=np.concatenate((rgb[:,:edge],rgb[:,-edge:]),axis=1)
    background=np.median(edges,axis=1)
    spread=np.linalg.norm(edges-background[:,None,:],axis=2)
    tolerance=max(12.,float(np.quantile(spread,.95))*3)
    distance=np.linalg.norm(rgb-background[:,None,:],axis=2)
    visible=mask&(distance<=tolerance)
    support=float(visible.sum()/max(1,mask.sum()))
    # White garments on white scenery may be indistinguishable from background.
    leg_samples=[]
    for y in rows:
        for (x0,y0),(x1,y1) in ((a,c),(b,d)):
            x=int(x0+(x1-x0)*(y-y0)/max(1,y1-y0))
            if 0<=x<w:leg_samples.append(distance[y,x])
    contrast=float(np.median(leg_samples)) if leg_samples else 0.
    metrics={'visible_gap_fraction':support,'gap_pixels':int(visible.sum()),
        'background_tolerance_rgb':tolerance,'leg_background_distance':contrast,'rows':[start,end]}
    if support<.60 or contrast<=tolerance*2 or visible.sum()<30:
        raise RegionError('TROUSER_GAP_UNCERTAIN',
            'Chưa xác định được khoảng nền giữa hai cẳng chân trên ảnh người (chân sát nhau, bị che hoặc khó tách nền). '
            'Chưa chạy thử quần; chọn ảnh toàn thân thấy rõ hai chân để tránh kết quả quần bị liền thành váy.',metrics)
    return visible,background,tolerance,metrics


def validate_leg_gap(result,reference):
    mask,background,tolerance,metrics=reference
    rgb=np.array(result).astype(float)
    distance=np.linalg.norm(rgb-background[:,None,:],axis=2)
    retained=float(np.count_nonzero(mask&(distance<=tolerance))/max(1,mask.sum()))
    measured={**metrics,'retained_visible_gap_fraction':retained}
    if retained<.90:
        raise RegionError('TROUSER_STRUCTURE_UNCONFIRMED',
            'Kết quả làm mất khoảng tách hai chân, chưa xác nhận được hai ống quần. '
            'Không trả ảnh này làm kết quả thử quần thành công.',measured)
    return measured
