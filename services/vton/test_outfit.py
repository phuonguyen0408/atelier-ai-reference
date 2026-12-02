import base64
from io import BytesIO
from unittest.mock import patch
import numpy as np
import pytest
from pathlib import Path
from PIL import Image
import torch
from fastapi.testclient import TestClient
from .app import app, PhotoRequest
from .engine import Engine, encode_image, sample
from .regions import clothing_regions, preserve_region


def points():
    p=[None]*134
    for i,value in {0:(50,15),5:(35,30),6:(65,30),7:(25,45),8:(75,45),
                    9:(20,60),10:(80,60),11:(40,65),12:(60,65),
                    13:(40,100),14:(60,100),15:(40,140),16:(60,140)}.items():p[i]=value
    return p


def test_masked_pass_preserves_every_pixel_outside_region_and_previous_item():
    masks=clothing_regions((100,160),points(),['top','bottom'])
    top,bottom=[np.asarray(masks[slot]) for slot in ['top','bottom']]
    assert not np.any((top>0)&(bottom>0))

    assert top[15,50]==0 and bottom[15,50]==0
    original=Image.new('RGB',(100,160),(10,20,30))
    red=Image.new('RGB',original.size,(255,0,0));green=Image.new('RGB',original.size,(0,255,0))
    first=preserve_region(original,red,masks['top'])
    final=preserve_region(first,green,masks['bottom'])
    assert np.array_equal(np.asarray(final)[top>0],np.asarray(first)[top>0])
    assert np.array_equal(np.asarray(final)[(top==0)&(bottom==0)],np.asarray(original)[(top==0)&(bottom==0)])
    assert np.any(np.asarray(final)!=np.asarray(original))


def test_regions_fail_closed_without_required_body_landmarks():
    p=points();p[15]=None
    with pytest.raises(ValueError,match='cổ chân'):clothing_regions((100,160),p,['bottom'])
    assert clothing_regions((100,160),p,['top'])


def test_ambiguous_regions_error_identifies_person_photo_not_catalog(monkeypatch):
    from . import regions
    overlap=np.ones((160,100),dtype=bool)
    monkeypatch.setattr(regions,'appearance_clothing',lambda *args:(overlap.copy(),overlap.copy()))
    with pytest.raises(ValueError) as error:
        clothing_regions((100,160),points(),['top','bottom'],Image.new('RGB',(100,160)))
    message=str(error.value)
    assert 'ảnh người bạn tải lên' in message
    assert 'Ảnh của bạn' in message
    assert 'không cần tải lại' in message


def test_appearance_masks_cover_cloth_and_lock_actual_unselected_colors():
    source=Path(__file__).resolve().parents[2]/'tests/fixtures/vton/person.jpg'
    image=Image.open(source).convert('RGB');image.thumbnail((864,864),Image.Resampling.LANCZOS)
    p=[None]*134
    for i,value in {0:(283,102),5:(351,194),6:(214,194),7:(366,312),8:(195,309),
        9:(389,415),10:(176,415),11:(333,385),12:(237,388),13:(330,590),14:(233,590),
        15:(328,775),16:(233,777)}.items():p[i]=value
    masks=clothing_regions(image.size,p,['top','bottom'],image)
    r,g,b=np.moveaxis(np.array(image,dtype=float),-1,0)
    yy=np.arange(image.height)[:,None]
    # Restrict the independent color annotation to the torso; fingertips also
    # contain dark red pixels and must remain protected skin.
    shirt=(r>g*1.5)&(r>b*1.5)&(r>65)&(yy>150)&(yy<380)
    jeans=(b>r*1.25)&(b>g*1.04)&(b>80)
    top,bottom=[np.asarray(masks[slot]) for slot in ['top','bottom']]
    assert shirt.sum()>20000 and jeans.sum()>40000
    assert np.count_nonzero(top[shirt]==255)/shirt.sum()>.995
    assert np.count_nonzero(bottom[jeans]==255)/jeans.sum()>.999
    assert not np.any(top[jeans])
    assert not np.any(bottom[shirt])
    assert not np.any((top>0)&(bottom>0))

    # A top-only crop with hips and hands visible does not require knees.
    cropped=image.crop((0,0,image.width,450))
    for i in (13,14,15,16):p[i]=None
    top_crop=clothing_regions(cropped.size,p,['top'],cropped)['top']
    assert top_crop.size==cropped.size and np.count_nonzero(np.asarray(top_crop))>20000


def test_masked_sampler_locks_frozen_context_at_each_timestep():
    person=torch.ones(1,4,24,24)*.25
    mask=torch.zeros(1,1,24,24);mask[:,:,:12]=1
    seen=[]
    def velocity(noise,*args):
        seen.append(noise.clone());return torch.ones_like(noise)
    output=sample(velocity,person,person,1,steps=3,edit_mask=mask)
    assert torch.allclose(output[:,:,12:],person[:,:3,12:])
    assert not torch.allclose(output[:,:,:12],person[:,:3,:12])


@pytest.mark.parametrize('top,bottom,order,expected',[
    (True,False,'top-bottom',['tops']),(False,True,'top-bottom',['bottoms']),
    (True,True,'top-bottom',['tops','bottoms']),(True,True,'bottom-top',['bottoms','tops']),
    (True,True,None,['bottoms','tops'])])
def test_engine_orders_only_selected_passes_and_preserves_first_item(monkeypatch,top,bottom,order,expected):
    from . import engine as module
    monkeypatch.setattr(module,'pose_points',lambda *args:points())
    def fixture_regions(size,p,slots,image,source_masks=None,**kwargs):
        masks=clothing_regions(size,p,slots)
        if source_masks is not None:
            source_masks.update({slot:Image.fromarray((np.array(mask)==255).astype('uint8')*255) for slot,mask in masks.items()})
        return masks
    monkeypatch.setattr(module,'clothing_regions',fixture_regions)
    engine=Engine.__new__(Engine);engine.pose=None
    calls=[];person=Image.new('RGB',(100,160),(10,20,30))
    def infer(current,garment,category,mask,landmarks,**kwargs):
        calls.append((category,np.array(current)))
        return Image.new('RGB',person.size,'red' if category=='tops' else 'green')
    engine.infer_image=infer
    result=engine.generate_outfit(person,person if top else None,person if bottom else None,
        **({'order':order} if order else {}))
    assert [call[0] for call in calls]==expected
    final=Image.open(BytesIO(base64.b64decode(result['image'].split(',',1)[1])))
    assert final.format=='PNG' and len(result['inference']['stages'])==len(expected)
    if len(calls)==2:
        masks=clothing_regions(person.size,points(),['top','bottom'])
        first=masks['top' if expected[0]=='tops' else 'bottom']
        assert np.array_equal(np.asarray(final)[np.asarray(first)>0],calls[1][1][np.asarray(first)>0])


def test_service_validates_both_images_before_starting_any_inference(monkeypatch):
    monkeypatch.delenv('ATELIER_VTON_WEIGHTS',raising=False)
    image=encode_image(Image.new('RGB',(32,48),'red'))
    class FakeEngine:
        calls=[]
        def generate_outfit(self,person,top,bottom):
            self.calls.append((top is not None,bottom is not None))
            return {'image':image}
    engine=FakeEngine()
    with TestClient(app) as client:
        app.state.engine=engine
        for selection in [{'top':{'garment':image}},{'bottom':{'garment':image}},
                          {'top':{'garment':image},'bottom':{'garment':image}}]:
            assert client.post('/try-on',json={'person':image,**selection}).status_code==200
        assert engine.calls==[(True,False),(False,True),(True,True)]
        assert client.post('/try-on',json={'person':image}).status_code==422
        assert client.post('/try-on',json={'person':image,'top':{'garment':image},'bottom':{'garment':'invalid'}}).status_code==400
        assert len(engine.calls)==3
        assert client.post('/try-on',json={'person':image,'top':{'garment':image,'category':'bottoms'}}).status_code==422
        def failed_second_pass(*args):
            raise RuntimeError('second pass failed')
        engine.generate_outfit=failed_second_pass
        response=client.post('/try-on',json={'person':image,'top':{'garment':image},'bottom':{'garment':image}})
        assert response.status_code==503 and 'image' not in response.json()
