"""Leakage regressions. Controlled colors are annotations, never inference results."""
import json
from pathlib import Path
import numpy as np
import pytest
import torch
from PIL import Image
from .replacement import replacement_inputs,opaque_clothing_region
from .regions import clothing_regions,preserve_region
from .dress import dress_region
from .engine import decode_image,encode_image,sample

ROOT=Path(__file__).resolve().parents[2]


def fixture():
    image=decode_image(encode_image(Image.open(ROOT/'tests/fixtures/vton/person.jpg').convert('RGB')))
    return image,json.loads((ROOT/'tests/fixtures/vton/person.landmarks.json').read_text())


def test_old_white_clothing_is_never_blended_into_generated_core():
    person=np.zeros((80,60,3),'uint8');person[:]=(35,55,75);person[20:60,20:40]=255
    person=Image.fromarray(person)
    detected=np.zeros((80,60),'uint8');detected[20:60,20:40]=255;detected[35:38,28:30]=0
    alpha=np.zeros_like(detected);alpha[17:63,17:43]=128;alpha[20:60,20:40]=255
    alpha,erase=opaque_clothing_region(Image.fromarray(alpha),Image.fromarray(detected))
    context,support=replacement_inputs(person,alpha,erase)
    assert np.array_equal(np.asarray(context),np.asarray(person))
    assert set(np.unique(np.asarray(support)))=={0,255}
    untouched=np.asarray(alpha)==0
    assert np.array_equal(np.asarray(context)[untouched],np.asarray(person)[untouched])
    # Composite contract: even a white source cannot ghost through an opaque
    # replacement core. Black is an explicit control, not a model success image.
    result=preserve_region(person,Image.new('RGB',person.size,'black'),alpha)
    assert np.all(np.asarray(result)[20:60,20:40]==0)
    assert np.array_equal(np.asarray(result)[untouched],np.asarray(person)[untouched])


def test_refinement_does_not_cross_protection_or_unselected_support():
    alpha=np.zeros((40,40),'uint8');alpha[5:35,5:20]=128;alpha[5:35,22:35]=128
    alpha[14:20,13:18]=0
    source=np.zeros_like(alpha);source[10:30,8:20]=255
    refined,erase=opaque_clothing_region(Image.fromarray(alpha),Image.fromarray(source))
    assert not np.any(np.asarray(erase)[alpha==0])
    assert not np.any(np.asarray(erase)[:,22:])
    assert np.array_equal(np.asarray(refined)>0,alpha>0)


def test_inconsistent_source_coverage_and_empty_detection_fail_before_sampling():
    person=Image.new('RGB',(32,32),'white');source=Image.new('L',person.size,255)
    with pytest.raises(ValueError,match='phủ hoàn toàn'):
        replacement_inputs(person,Image.new('L',person.size,128),source)
    with pytest.raises(ValueError,match='nhận diện'):
        replacement_inputs(person,source,Image.new('L',person.size))


def test_fractional_alpha_is_not_reinjected_at_every_sampling_step():
    person=torch.ones(1,4,24,24)*.8
    alpha=torch.zeros(1,1,24,24);alpha[:,:,:12]=.15
    torch.manual_seed(123);initial=torch.randn_like(person[:,:3])
    torch.manual_seed(123)
    output=sample(lambda noise,*args:torch.zeros_like(noise),person,person,3,steps=3,edit_mask=alpha)
    assert torch.equal(output[:,:,:12],initial[:,:,:12])
    assert torch.allclose(output[:,:,12:],person[:,:3,12:])


@pytest.mark.parametrize('slots',[['top'],['bottom'],['top','bottom']])
def test_only_selected_source_clothing_is_fully_replaced_and_masks_remain_disjoint(slots):
    person,points=fixture();sources={}
    masks=clothing_regions(person.size,points,slots,person,source_masks=sources)
    assert set(sources)==set(slots)
    r,g,b=np.array(person,dtype=float).transpose(2,0,1);y,x=np.mgrid[:person.height,:person.width]
    # Torso annotation excludes red-tinted skin shadows on the exposed arms.
    shirt=(r>g*1.5)&(r>b*1.5)&(r>65)&(y>150)&(y<380)&(x>225)&(x<340)
    jeans=(b>r*1.25)&(b>g*1.04)&(b>80)
    for slot in slots:
        context,support=replacement_inputs(person,masks[slot],sources[slot])
        selected=shirt if slot=='top' else jeans;other=jeans if slot=='top' else shirt
        erased=np.asarray(sources[slot])>0
        assert np.count_nonzero(erased&selected)/selected.sum()>.995
        assert not np.any(erased&other)
        assert np.array_equal(np.asarray(context)[other],np.asarray(person)[other])
        assert np.all(np.asarray(masks[slot])[erased]==255)
    if len(slots)==2:assert not np.any((np.asarray(masks['top'])>0)&(np.asarray(masks['bottom'])>0))


def test_dress_fully_replaces_upper_and_lower_source_without_reinjecting_detected_fabric():
    person,points=fixture();sources={};diagnostics={}
    mask=dress_region(person,points,diagnostics,sources)
    context,support=replacement_inputs(person,mask,sources['dress'])
    erased=np.asarray(sources['dress'])>0;detected=np.asarray(diagnostics['images']['dress-detected-clothing'])>0
    assert np.all(np.asarray(mask)[detected]==255)
    assert np.all(np.asarray(support)[erased]==255)
    protected=np.asarray(diagnostics['images']['protected'])>0
    assert not np.any(erased&protected)
    assert np.array_equal(np.asarray(context)[protected],np.asarray(person)[protected])
    assert erased[250,280] and erased[600,240]


def test_engine_keeps_rgb_context_and_pose_but_uses_binary_generation_support(monkeypatch):
    from . import engine as module
    person=Image.new('RGB',(32,48),'white');garment=Image.new('RGB',person.size,'black')
    alpha=np.zeros((48,32),'uint8');alpha[9:39,7:25]=128;alpha[10:38,8:24]=255
    source=np.zeros_like(alpha);source[10:38,8:24]=255
    alpha,source=Image.fromarray(alpha),Image.fromarray(source)
    monkeypatch.setattr(module,'pose_map',lambda *args:Image.new('L',person.size,255))
    captured={}
    def capture(model,p,g,label,steps,edit_mask):
        captured.update(p=p,g=g,label=label,support=edit_mask)
        return torch.full_like(p[:,:3],-.5)
    monkeypatch.setattr(module,'sample',capture)
    engine=module.Engine.__new__(module.Engine);engine.device=torch.device('cpu');engine.dtype=torch.float32;engine.pose=None;engine.model=None;engine.steps=30
    engine.infer_image(person,garment,'tops',alpha,source_mask=source)
    assert captured['label']==1
    assert torch.all(captured['p'][:,3]==1)
    assert torch.all(captured['p'][0,:3,432,288]==1)
    assert set(captured['support'].unique().tolist())=={0,1}
    with pytest.raises(ValueError,match='Thiếu vùng vải'):
        engine.infer_image(person,garment,'tops',alpha)
