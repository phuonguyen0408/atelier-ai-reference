import json
from pathlib import Path
from unittest.mock import patch
import numpy as np
import pytest
from PIL import Image
from fastapi.testclient import TestClient
from .app import app,PhotoRequest
from .engine import Engine,decode_image,encode_image,require_image_change
from .dress import dress_region
from .trousers import leg_gap_reference,validate_leg_gap
from .region_geometry import RegionError

ROOT=Path(__file__).resolve().parents[2]


def test_output_rejects_unchanged_pixels_even_after_reencoding():
    image=Image.new('RGB',(32,64),'gray')
    with pytest.raises(ValueError,match='ảnh gốc'):
        require_image_change(image,decode_image(encode_image(image,'PNG')))


def fixture():
    person=decode_image(encode_image(Image.open(ROOT/'tests/fixtures/vton/person-tonal.jpg').convert('RGB')))
    points=json.loads((ROOT/'tests/fixtures/vton/person-tonal.landmarks.json').read_text())
    return person,points


def test_dress_has_independent_one_pass_and_preserves_protected_pixels(monkeypatch):
    from . import engine as module
    person,points=fixture();monkeypatch.setattr(module,'pose_points',lambda *args:points)
    def forbidden(*args,**kwargs):raise AssertionError('Dress must not split into top and bottom')
    monkeypatch.setattr(module,'clothing_regions',forbidden)
    engine=Engine.__new__(Engine);engine.pose=None;calls=[]
    def infer(person,garment,category,mask,landmarks,**kwargs):
        calls.append(category);return Image.new('RGB',person.size,'black')
    engine.infer_image=infer
    result=engine.generate_dress(person,person)
    final=decode_image(result['image']);d={};mask=dress_region(person,points,d)
    changed=np.any(np.array(final)!=np.array(person),axis=2)
    assert calls==['one-pieces'] and result['inference']['category']=='one-pieces'
    assert not np.any(changed[np.array(mask)==0])
    assert not np.any(changed[np.array(d['images']['protected'])>0])
    assert np.count_nonzero(changed)>10000


def test_dress_missing_legs_fails_before_inference():
    person,points=fixture();points[15]=None
    with pytest.raises(RegionError,match='cổ chân'):dress_region(person,points)


def test_dress_detailed_hands_do_not_freeze_a_misplaced_body_wrist_on_clothes():
    from .regions import protected_regions
    person,points=fixture()
    # Deliberately put the coarse body wrist on fabric, leaving detailed hand
    # landmarks intact. This reproduced a circular patch of the old skort.
    points[10]=points[12]
    assert sum(point is not None for point in points[112:133])>=6
    diagnostics={}
    mask=np.asarray(dress_region(person,points,diagnostics))
    x,y=points[10]
    protected=np.asarray(diagnostics['images']['protected'])
    assert protected[y,x]==0 and mask[y,x]==255
    expected=list(points);expected[9]=expected[10]=None
    width=np.linalg.norm(np.array(points[5])-points[6])
    hand_protection=np.asarray(protected_regions(person.size,expected,width))>0
    assert np.all(protected[hand_protection]==255)


def test_dress_mask_covers_old_jeans_hips_and_cuffs_without_exposing_shoes():
    person=decode_image(encode_image(Image.open(ROOT/'tests/fixtures/vton/person.jpg').convert('RGB')))
    points=json.loads((ROOT/'tests/fixtures/vton/person.landmarks.json').read_text())
    d={};mask=np.array(dress_region(person,points,d))
    r,g,b=np.array(person,dtype=float).transpose(2,0,1)
    original_jeans=(b>r*1.25)&(b>g*1.04)&(b>80)
    assert original_jeans.sum()>50000
    assert not np.any(mask[original_jeans]==0)
    # Ground-truth old color is only available for this synthetic fixture;
    # this does not claim semantic segmentation of arbitrary user photos.
    assert np.count_nonzero(mask[original_jeans]==255)/original_jeans.sum()>.998
    assert not np.any(mask[np.array(d['images']['protected'])>0])


def test_real_leg_gap_accepts_fixture_and_rejects_joined_cloth_control():
    person,points=fixture();reference=leg_gap_reference(person,points)
    assert validate_leg_gap(person,reference)['retained_visible_gap_fraction']==1
    # Explicit negative control, never an image presented as a generated result.
    invalid=np.array(person);invalid[reference[0]]=(60,60,60)
    with pytest.raises(RegionError) as caught:validate_leg_gap(Image.fromarray(invalid),reference)
    assert caught.value.reason=='TROUSER_STRUCTURE_UNCONFIRMED'


def test_closed_or_hidden_leg_gap_rejects_without_guessing_category():
    person,points=fixture()
    points[14]=points[13];points[16]=points[15]
    with pytest.raises(RegionError) as caught:leg_gap_reference(person,points)
    assert caught.value.reason=='TROUSER_GAP_UNCERTAIN'


def test_dress_api_rejects_mixed_slots_and_decodes_before_inference(monkeypatch):
    monkeypatch.delenv('ATELIER_VTON_WEIGHTS',raising=False)
    image=encode_image(Image.new('RGB',(32,64),'gray'))
    class Fake:
        calls=0
        def generate_dress(self,person,garment):
            self.calls+=1;return {'image':image,'inference':{'seconds':1}}
    fake=Fake()
    with TestClient(app) as client:
        app.state.engine=fake
        for selection in [{'dress':{'garment':image},'top':{'garment':image}},
                          {'dress':{'garment':image},'bottom':{'garment':image}}]:
            assert client.post('/try-on',json={'person':image,**selection}).status_code==422
        assert client.post('/try-on',json={'person':image,'dress':{'garment':'invalid'}}).status_code==400
        assert fake.calls==0
        assert client.post('/try-on',json={'person':image,'dress':{'garment':image}}).status_code==200
        assert fake.calls==1
