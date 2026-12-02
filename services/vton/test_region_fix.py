"""Same-tone fixture regression; requires no checkpoint or inference download."""
import json
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from .region_geometry import RegionError
from .regions import clothing_regions

FIXTURES=Path(__file__).resolve().parents[2]/'tests/fixtures/vton'


def fixture():
    image=Image.open(FIXTURES/'person-tonal.jpg').convert('RGB')
    image.thumbnail((864,864),Image.Resampling.LANCZOS)
    points=json.loads((FIXTURES/'person-tonal.landmarks.json').read_text())
    return image,points


@pytest.mark.parametrize('slots',[['top'],['bottom'],['top','bottom']])
def test_same_tone_raw_overlap_resolves_without_color_contrast(slots):
    image,points=fixture();diagnostics={}
    masks=clothing_regions(image.size,points,slots,image,diagnostics)
    # This fixture reproduces the original rejection, not an easy disjoint case.
    assert diagnostics['raw_overlap_ratio']>.30
    assert diagnostics['method']=='joint_anatomical_ownership'
    assert diagnostics['top_anatomical_core_support']>.95
    assert diagnostics['bottom_anatomical_core_support']>.95
    assert diagnostics['resolved_overlap_area']==0
    protected=np.array(diagnostics['images']['protected'])>0
    for slot in slots:
        mask=np.array(masks[slot])
        assert mask.shape==(image.height,image.width)
        assert np.count_nonzero(mask)>20000
        assert not np.any(mask[protected])


def test_missing_landmarks_report_actual_missing_region():
    image,points=fixture();points[11]=None
    with pytest.raises(RegionError) as caught:
        clothing_regions(image.size,points,['top','bottom'],image)
    assert caught.value.reason=='POSE_LANDMARKS_MISSING'
    assert 'hông trái' in str(caught.value)


def test_cropped_body_rejected_before_segmentation():
    image,points=fixture()
    with pytest.raises(RegionError) as caught:
        clothing_regions((image.width,250),points,['top','bottom'],image.crop((0,0,image.width,250)))
    assert caught.value.reason=='POSE_LANDMARKS_OUTSIDE_IMAGE'


def test_unbounded_foreground_is_not_silently_partitioned(monkeypatch):
    from . import regions
    image,points=fixture()
    entire=np.ones((image.height,image.width),bool)
    monkeypatch.setattr(regions,'appearance_clothing',lambda *args:(entire.copy(),entire.copy()))
    with pytest.raises(RegionError) as caught:
        clothing_regions(image.size,points,['top','bottom'],image)
    assert caught.value.reason=='FOREGROUND_OUTSIDE_BODY'
    assert caught.value.metrics['outside_anatomical_envelope_ratio']>.20


def test_missing_foreground_is_not_returned_as_success(monkeypatch):
    from . import regions
    image,points=fixture()
    empty=np.zeros((image.height,image.width),bool)
    monkeypatch.setattr(regions,'appearance_clothing',lambda *args:(empty.copy(),empty.copy()))
    with pytest.raises(RegionError) as caught:
        clothing_regions(image.size,points,['top','bottom'],image)
    assert caught.value.reason=='INSUFFICIENT_TOP_FOREGROUND'


def test_hand_hiding_waist_has_specific_error():
    image,points=fixture()
    from .region_geometry import waist_position
    p=np.array([v if v else (0,0) for v in points],float)
    waist,_=waist_position(image,(p[5]+p[6])/2,(p[11]+p[12])/2,np.linalg.norm(p[5]-p[6]))
    points[9]=waist.tolist()
    with pytest.raises(RegionError) as caught:
        clothing_regions(image.size,points,['top','bottom'],image)
    assert caught.value.reason=='WAIST_OCCLUDED_BY_HAND'


def test_actual_segmentation_rejects_no_detail_even_with_known_pose():
    image,points=fixture()
    with pytest.raises(RegionError) as caught:
        clothing_regions(image.size,points,['top','bottom'],Image.new('RGB',image.size,(220,220,220)))
    assert caught.value.reason=='NO_IMAGE_DETAIL'
