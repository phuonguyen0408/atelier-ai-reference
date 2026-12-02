"""Detector retries use real measurements, retaining input image geometry."""
from unittest.mock import patch
import numpy as np
import pytest
from PIL import Image
from .pose import pose_points
from . import pose as pose_module
from .dress import dress_region
from .test_photo_categories import fixture


def detection(score=.8):
    xy=np.tile([50.,60.],(133,1));xy[5]=[35,30];xy[6]=[65,30];xy[11]=[40,65];xy[12]=[60,65]
    return xy,np.full(133,score)


def test_clear_pose_needs_one_detection_and_no_warning():
    with patch.object(pose_module,'_detect',return_value=detection()) as detect:
        points=pose_points(Image.new('RGB',(100,100)),None)
    assert detect.call_count==1 and not points.warnings


def test_low_confidence_retries_once_without_mutating_image_or_inventing_points():
    image=Image.new('RGB',(100,100),'gray');original=image.tobytes()
    xy,score=detection(.25);score[7]=0
    with patch.object(pose_module,'_detect',return_value=(xy,score)) as detect:
        points=pose_points(image,None)
    assert detect.call_count==2 and points[7] is None and points.warnings
    assert points[5]==(35,30) and image.tobytes()==original


def test_retry_selects_one_coherent_detection_and_rejects_missing_required_region():
    first=detection(.1);second=detection();second[0][11]=[42,66]
    with patch.object(pose_module,'_detect',side_effect=[first,second]):
        assert pose_points(Image.new('RGB',(100,100)),None)[11]==(42,66)
    with patch.object(pose_module,'_detect',return_value=first) as detect:
        with pytest.raises(ValueError,match='thiếu hoặc bị cắt'):pose_points(Image.new('RGB',(100,100)),None)
    assert detect.call_count==2


def test_raised_arms_are_reported_as_best_effort_not_rejected():
    xy,score=detection();xy[9]=[25,10]
    with patch.object(pose_module,'_detect',return_value=(xy,score)):
        points=pose_points(Image.new('RGB',(100,100)),None)
    assert points[9]==(25,10) and points.warnings


def test_complete_best_effort_pose_wins_over_incomplete_high_confidence_pose():
    first=detection();first[1][11]=.1
    second=detection(.25)
    with patch.object(pose_module,'_detect',side_effect=[first,second]):
        points=pose_points(Image.new('RGB',(100,100)),None)
    assert points[11]==(40,65) and points.warnings


def test_dress_missing_elbow_and_knee_keeps_observed_regions_without_zero_coordinate_limbs():
    person,points=fixture();points[7]=points[13]=None
    mask=dress_region(person,points)
    assert mask.getbbox() is not None and np.array(mask)[0,0]==0
