"""Separate opaque source-clothing replacement from the final blend edge."""
import numpy as np
import cv2
from PIL import Image


def opaque_clothing_region(alpha, detected):
    """Close enclosed fabric holes and remove a 2px source-color fringe.

    Constrain refinement to the existing edit support: never cross a protected
    pixel or the unselected garment. This does not grow the editable silhouette.
    """
    values=np.asarray(alpha).copy()
    source=(np.asarray(detected)>0).astype('uint8')
    inverse=np.pad(1-source,1,constant_values=1)
    cv2.floodFill(inverse,None,(0,0),2)
    filled=(source>0)|(inverse[1:-1,1:-1]==1)
    radius=max(1,round(alpha.height/864*2))
    buffered=cv2.dilate(filled.astype('uint8'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(radius*2+1,radius*2+1)))>0
    erase=buffered&(values>0)
    values[erase]=255
    return Image.fromarray(values),Image.fromarray(erase.astype('uint8')*255)


def replacement_inputs(person, alpha, source_clothing):
    if alpha.mode != 'L' or source_clothing.mode != 'L' or alpha.size != person.size or source_clothing.size != person.size:
        raise ValueError('Mask thay trang phục không khớp ảnh người.')
    values=np.asarray(alpha)
    cloth=np.asarray(source_clothing)>0
    if not np.any(cloth):
        raise ValueError('Chưa nhận diện được vùng vải cần thay; chưa chạy inference.')
    # The source garment must never be a feather/preservation region. Reject
    # inconsistent masks instead of silently restoring the old clothing later.
    if np.any(values[cloth]!=255):
        raise ValueError('Vùng vải cũ chưa được phủ hoàn toàn bởi mask thay thế.')
    # FASHN's segmentation-free RGB is identity/pose context, not an overlay.
    # Keep it intact: gray-conditioned trials caused jumpsuits/white stockings.
    # The sample state uses fresh noise throughout this binary support and
    # never mixes the source cloth back in. Soft alpha is used only at the end.
    workspace=values>0
    support=Image.fromarray(workspace.astype('uint8')*255)
    return person,support
