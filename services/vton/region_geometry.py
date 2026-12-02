"""Joint anatomical ownership for appearance masks; no color-contrast gate."""
import cv2
import numpy as np


class RegionError(ValueError):
    def __init__(self, reason, message, metrics=None):
        super().__init__(message)
        self.reason=reason
        self.metrics=metrics or {}


def waist_position(image, shoulders, hips, width):
    axis=(hips-shoulders)/np.linalg.norm(hips-shoulders)
    lateral=np.array([axis[1],-axis[0]])
    fractions=np.linspace(.62,.96,69)
    method='anatomical_prior'
    chosen=.76
    strength=0.
    if image is not None:
        gray=cv2.cvtColor(np.array(image.convert('RGB')),cv2.COLOR_RGB2GRAY).astype(np.float32)
        gx=cv2.Sobel(gray,cv2.CV_32F,1,0,ksize=3)
        gy=cv2.Sobel(gray,cv2.CV_32F,0,1,ksize=3)
        edge=np.abs(gx*axis[0]+gy*axis[1])
        cross=np.linspace(-.32,.32,51)*width
        centers=shoulders[None,:]+fractions[:,None]*(hips-shoulders)[None,:]
        coords=centers[:,None,:]+cross[None,:,None]*lateral[None,None,:]
        sampled=cv2.remap(edge,coords[:,:,0].astype('float32'),coords[:,:,1].astype('float32'),
            cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
        scores=np.median(sampled,axis=1)*np.exp(-.5*((fractions-.76)/.09)**2)
        best=int(scores.argmax()); strength=float(scores[best])
        if strength>max(8.,float(np.median(scores))*2):
            chosen=float(fractions[best]);method='pose_and_waist_edge'
    return shoulders+chosen*(hips-shoulders),{'fraction':chosen,'method':method,'edge_strength':strength}


def validate_foreground(raw_top,raw_bottom,upper,lower,width):
    foreground=raw_top|raw_bottom
    radius=max(2,int(width*.12))
    envelope=cv2.dilate(((upper>0)|(lower>0)).astype('uint8'),
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*radius+1,2*radius+1)))>0
    outside=int(np.count_nonzero(foreground&~envelope))
    metrics={'raw_top_area':int(raw_top.sum()),'raw_bottom_area':int(raw_bottom.sum()),
        'raw_overlap_area':int(np.count_nonzero(raw_top&raw_bottom)),
        'outside_anatomical_envelope_area':outside,
        'outside_anatomical_envelope_ratio':outside/max(1,int(foreground.sum()))}
    if metrics['outside_anatomical_envelope_ratio']>.20:
        raise RegionError('FOREGROUND_OUTSIDE_BODY',
            'Vùng vải nhận diện trên ảnh người bạn tải lên lan ra ngoài cơ thể quá nhiều. '
            'Chưa xác định được biên người với nền. Hãy kiểm tra ảnh ở mục “Ảnh của bạn”; không cần tải lại ảnh sản phẩm.',metrics)
    return metrics


def joint_ownership(raw_top, raw_bottom, upper, lower, p, width, shoulders, hips, waist, slots):
    foreground=raw_top|raw_bottom
    metrics=validate_foreground(raw_top,raw_bottom,upper,lower,width)
    shape=raw_top.shape
    top_seed=np.zeros(shape,'uint8');bottom_seed=np.zeros(shape,'uint8')
    torso=np.linalg.norm(hips-shoulders);axis=(hips-shoulders)/torso
    lateral=(p[6]-p[5])/width
    def polygon(mask,center_a,center_b,halfwidth):
        corners=np.array([center_a-lateral*halfwidth,center_a+lateral*halfwidth,
            center_b+lateral*halfwidth,center_b-lateral*halfwidth],np.int32)
        cv2.fillConvexPoly(mask,corners,255)
    polygon(top_seed,shoulders+axis*torso*.10,waist-axis*torso*.10,width*.25)
    polygon(bottom_seed,waist+axis*torso*.10,hips+axis*width*.10,width*.23)
    core_top=top_seed.copy()
    core_bottom=bottom_seed.copy()
    for a,b in ((5,7),(7,9),(6,8),(8,10)):
        if p[a,1]>0 and p[b,1]>0:
            cv2.line(top_seed,tuple(p[a].astype(int)),tuple(p[b].astype(int)),255,max(2,int(width*.09)))
    for a,b in ((11,13),(13,15),(12,14),(14,16)):
        if p[a,1]>0 and p[b,1]>0:
            cv2.line(bottom_seed,tuple(p[a].astype(int)),tuple(p[b].astype(int)),255,max(2,int(width*.09)))
    for slot,core in [('top',core_top),('bottom',core_bottom)]:
        support=float(np.count_nonzero(foreground&(core>0))/max(1,np.count_nonzero(core)))
        metrics[slot+'_anatomical_core_support']=support
        if slot in slots and support<.35:
            label='áo' if slot=='top' else 'quần'
            raise RegionError('INSUFFICIENT_'+slot.upper()+'_FOREGROUND',
                'Thiếu vùng ảnh hỗ trợ tại '+label+' trên ảnh người: vùng vải không phủ được lõi cơ thể đã xác định. '
                'Hãy kiểm tra người có bị cắt/che khuất ở mục “Ảnh của bạn”; không cần tải lại ảnh sản phẩm.',metrics)
    distances=[cv2.distanceTransform(np.where(seed>0,0,255).astype('uint8'),cv2.DIST_L2,5)
        for seed in (top_seed,bottom_seed)]
    owned_top=foreground&(distances[0]<=distances[1])
    owned_bottom=foreground&~owned_top
    metrics.update({'method':'joint_anatomical_ownership','resolved_top_area':int(owned_top.sum()),
        'resolved_bottom_area':int(owned_bottom.sum()),'resolved_overlap_area':int(np.count_nonzero(owned_top&owned_bottom))})
    return owned_top,owned_bottom,metrics,top_seed,bottom_seed
