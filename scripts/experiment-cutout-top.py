"""Single-case, opt-in conditioning experiment. Never imported by the API.

Default: prepare masks only. Review mask-overlays.png before --run-once.
Coordinates are manual annotations for the saved 490x864 case, not a segmenter.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import time
from unittest.mock import patch

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
CASE = ROOT / 'outputs/gold-cutout-case'
OUT = CASE / 'experiment'


def load(path, mode='RGB'):
    with Image.open(path) as image:
        return image.convert(mode)


def polygon(size, vertices):
    image = Image.new('L', size)
    ImageDraw.Draw(image).polygon(vertices, fill=255)
    return image


def prepare():
    person = load(CASE / 'person.png')
    if person.size != (490, 864):
        raise ValueError('Manual annotations only support the saved 490x864 input.')
    OUT.mkdir(exist_ok=True)
    # Trace the original skirt's upper edge, rather than the pose waist y=633.
    edge = [(0,643),(175,643),(183,650),(197,658),(220,663),
            (250,667),(280,671),(310,674),(340,678),(365,681),
            (389,686),(408,691),(422,700),(439,720),(490,720)]
    lower = polygon(person.size, edge + [(490,864),(0,864)])
    # Explicitly preserve original visible skin/necklaces, hair and lower scene.
    neckline = polygon(person.size, [(216,290),(330,290),(355,343),
        (325,371),(293,391),(266,377),(245,350)])
    hair = polygon(person.size, [(356,282),(390,300),(412,334),(421,385),
        (420,435),(409,483),(392,511),(394,466),(380,446),(385,415),
        (368,388),(365,354)])
    protected = np.maximum.reduce([np.array(lower),np.array(neckline),np.array(hair)])
    baseline_protection = np.array(load(CASE/'before/regions-protected.png','L'))
    protected = np.maximum(protected, baseline_protection)
    # Lower-skirt mask is separate from the other protected regions for checks.
    skirt = polygon(person.size, [(175,643),(183,650),(197,658),(220,663),
        (250,667),(280,671),(310,674),(340,678),(365,681),(389,686),
        (408,691),(422,700),(439,720),(447,800),(430,864),(185,864),
        (170,810),(165,740),(169,680)])
    skirt = Image.fromarray(np.minimum(np.array(skirt),np.array(lower)))
    raw = np.array(load(CASE/'before/regions-raw-top.png','L'))>0
    _, labels, stats, _ = cv2.connectedComponentsWithStats(raw.astype('uint8'))
    component = labels == (1 + np.argmax(stats[1:,cv2.CC_STAT_AREA]))
    fabric_outline = polygon(person.size, [(178,404),(188,390),(207,399),
        (230,420),(254,436),(281,443),(304,442),(329,433),(356,419),
        (381,402),(415,425),(420,482),(420,680),(235,680),
        (220,600),(200,550),(170,480)])
    source = component & (np.array(fabric_outline)>0) & (protected==0)
    baseline = np.array(load(CASE/'before/regions-top-mask.png','L'))
    # Generate the blouse down to the annotated skirt, covering old cut-out
    # skin where the new blouse should extend. No source skin is neutralized.
    torso = polygon(person.size, [(166,410),(190,390),(240,410),(310,420),
        (390,398),(414,460),(407,565),(421,700),(340,678),(250,667),(175,643)])
    target = np.maximum(baseline,np.array(torso))
    target[protected>0]=0
    target[source]=255
    alpha = np.minimum(target,np.array(Image.fromarray(target).filter(ImageFilter.GaussianBlur(1))))
    alpha[source]=255
    source_image = Image.fromarray(source.astype('uint8')*255)
    protected_image = Image.fromarray(protected)
    alpha_image = Image.fromarray(alpha)
    context = np.array(person).copy()
    context[source]=127
    context = Image.fromarray(context)
    for name,image in [('source-upper-fabric',source_image),('target-generation',alpha_image),
                       ('protected',protected_image),('protected-lower-skirt',skirt),
                       ('protected-visible-skin-accessories',neckline),('conditioning-person',context)]:
        image.save(OUT/(name+'.png'))
    sheet = Image.new('RGB',(person.width*3,person.height+24),'white')
    draw = ImageDraw.Draw(sheet)
    for i,(name,mask,color) in enumerate([
        ('Source fabric / neutralize',source_image,(255,40,40)),
        ('Target blouse / regenerate',alpha_image,(40,100,255)),
        ('Protected / preserve',protected_image,(40,255,100))]):
        overlay=Image.new('RGBA',person.size,color+(0,));overlay.putalpha(mask.point(lambda v:int(v*.45)))
        sheet.paste(Image.alpha_composite(person.convert('RGBA'),overlay).convert('RGB'),(i*person.width,24))
        draw.text((i*person.width+4,4),name,fill='black')
    sheet.save(OUT/'mask-overlays.png')
    assert not np.any(source & (protected>0))
    assert not np.any((alpha>0) & (protected>0))
    assert np.all(alpha[source]==255)
    assert np.array_equal(np.array(context)[~source],np.array(person)[~source])
    return person,source_image,alpha_image,protected_image,skirt,context


def run(images):
    if not args.masks_reviewed:
        raise ValueError('Review mask-overlays.png first; then pass --masks-reviewed.')
    # Exclusive marker prohibits accidental repeated expensive experiments.
    with (OUT/'inference-started.json').open('x') as marker:
        json.dump({'seed':42,'steps':30,'precision':'bfloat16','category':'tops'},marker)
    os.environ['ATELIER_VTON_DTYPE']='bfloat16'
    os.environ['ATELIER_VTON_STEPS']='30'
    import torch
    from services.vton import engine as module
    from services.vton.debug import DebugTrace
    person,source,alpha,protected,skirt,context=images
    points=json.loads((CASE/'before/trace.json').read_text())['regions']['points']
    garment=load(CASE/'garment.png')
    timings={};started=time.monotonic();engine=module.Engine(str(ROOT/'weights'),'mps')
    load_seconds=time.monotonic()-started
    original_inputs=module.replacement_inputs
    def conditioning(original,mask,cloth):
        _,support=original_inputs(original,mask,cloth)
        return context,support
    torch.manual_seed(42)
    # Patch only within this standalone process/call; production source unchanged.
    with torch.inference_mode(),patch.object(module,'replacement_inputs',conditioning):
        raw=engine.infer_image(person,garment,'tops',mask=alpha,points=points,
            timings=timings,debug=DebugTrace(OUT/'trace'),source_mask=source)
    aligned=raw.resize(person.size,Image.Resampling.LANCZOS)
    final=Image.composite(aligned,person,alpha)
    s,r,f=np.array(person),np.array(aligned),np.array(final)
    keep=np.array(protected)>0;lower=np.array(skirt)>0
    checks={'protected_pixels_changed':int(np.any(f!=s,axis=2)[keep].sum()),
        'lower_skirt_pixels_changed':int(np.any(f!=s,axis=2)[lower].sum()),
        'outside_edit_pixels_changed':int(np.any(f!=s,axis=2)[np.array(alpha)==0].sum()),
        'conditioning_changes_outside_source':int(np.any(np.array(context)!=s,axis=2)[np.array(source)==0].sum()),
        'model_load_seconds':load_seconds,'timings':timings,'visual_acceptance':'NOT_REVIEWED'}
    assert checks['protected_pixels_changed']==checks['lower_skirt_pixels_changed']==checks['outside_edit_pixels_changed']==0
    # Check uncompressed RGB arrays above, before any file encoding. PNG only.
    raw.save(OUT/'raw.png');aligned.save(OUT/'raw-aligned.png');final.save(OUT/'final.png')
    (OUT/'metrics.json').write_text(json.dumps(checks,indent=2))
    baseline_raw=load(CASE/'before/top-output-generated.png').resize(person.size,Image.Resampling.LANCZOS)
    panels=[('Baseline raw',baseline_raw),('Baseline final',load(CASE/'before/final.png')),
            ('Experiment raw',aligned),('Experiment final',final)]
    board=Image.new('RGB',(person.width*4,person.height+24),'white');draw=ImageDraw.Draw(board)
    crop=Image.new('RGB',(275*4,200))
    for i,(name,image) in enumerate(panels):
        board.paste(image,(i*person.width,24));draw.text((i*person.width+4,4),name,fill='black')
        crop.paste(image.crop((155,570,430,770)),(275*i,0))
    board.save(OUT/'comparison.png');crop.save(OUT/'waist-hip-100pct.png')
    print(json.dumps(checks,indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run-once',action='store_true')
    parser.add_argument('--masks-reviewed',action='store_true')
    args=parser.parse_args()
    if (OUT/'inference-started.json').exists():
        parser.error('Experiment already started; refusing to overwrite or repeat it.')
    images=prepare()
    manifest={'files':{name:hashlib.sha256((CASE/name).read_bytes()).hexdigest()
        for name in ('person.png','garment.png','before/trace.json')},
        'runtime_files':{str(path.relative_to(ROOT)):hashlib.sha256(path.read_bytes()).hexdigest()
            for path in (ROOT/'services/vton').glob('*.py')},
        'manual_annotations':'490x864 saved case only; not automatic segmentation'}
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2))
    if args.run_once:run(images)
    else:print('Prepared masks only. Review '+str(OUT/'mask-overlays.png'))
