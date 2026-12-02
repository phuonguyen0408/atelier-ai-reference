"""Explicit local GPU acceptance run; saves synthetic fixtures, not user photos.

Image quality is NEVER automatically marked PASS by this script.
"""
import argparse
import base64
from io import BytesIO
import json
import logging
import os
from pathlib import Path
import sys

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from services.vton.engine import Engine, decode_image, encode_image
from services.vton.pose import pose_points
from services.vton.regions import clothing_regions


def main():
    logging.basicConfig(level=logging.INFO,format='%(message)s')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--cases',nargs='+',default=['top','bottom','top-bottom','bottom-top'])
    args=parser.parse_args(); args.output.mkdir(parents=True,exist_ok=True)
    engine=Engine(str(ROOT/'weights'),os.getenv('ATELIER_VTON_DEVICE','mps'))
    with Image.open(ROOT/'tests/fixtures/vton/person.jpg') as source:
        person=decode_image(encode_image(source.convert('RGB')))
    with Image.open(ROOT/'public/images/products/c04.jpg') as source:
        top=decode_image(encode_image(source.convert('RGB')))
    with Image.open(ROOT/'public/images/collection.jpg') as source:
        width,height=source.size
        bottom=decode_image(encode_image(source.convert('RGB').crop((3*width//4,height//2,width,height))))
    for name,image in [('person',person),('top-c04',top),('bottom-c03',bottom)]:
        image.save(args.output/(name+'.png'))
    points=pose_points(person,engine.pose)
    masks=clothing_regions(person.size,points,['top','bottom'],person)
    for name,mask in masks.items(): mask.save(args.output/(name+'-mask.png'))
    original=np.asarray(person).astype(int)
    existing=args.output/'metrics.json'
    results=json.loads(existing.read_text()) if existing.exists() else {}
    for case in args.cases:
        print('CASE '+case,flush=True)
        selected=['top'] if case=='top' else ['bottom'] if case=='bottom' else ['top','bottom']
        result=engine.generate_outfit(person,top if 'top' in selected else None,
            bottom if 'bottom' in selected else None,order=case if '-' in case else 'top-bottom')
        image=Image.open(BytesIO(base64.b64decode(result['image'].split(',',1)[1]))).convert('RGB')
        image.save(args.output/(case+'.png'))
        union=np.maximum.reduce([np.asarray(masks[slot]) for slot in selected])>0
        difference=np.any(np.asarray(image).astype(int)!=original,axis=2)
        results[case]={**result['inference'],
            'pixels_changed_outside_computed_mask':int(np.sum(difference & ~union)),
            'pixels_changed_in_top_region':int(np.sum(difference & (np.asarray(masks['top'])>0))),
            'pixels_changed_in_bottom_region':int(np.sum(difference & (np.asarray(masks['bottom'])>0))),
            'visual_quality':'NOT_REVIEWED', 'image':case+'.png'}
        (args.output/'metrics.json').write_text(json.dumps(results,indent=2))
        print(json.dumps({case:results[case]}),flush=True)
    return 0


if __name__=='__main__': raise SystemExit(main())
