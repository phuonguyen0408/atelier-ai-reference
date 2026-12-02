"""GPU regression with audited catalog bytes and explicit debug artifacts.

Never marks image quality PASS. Use only opt-in local fixtures with --output.
"""
import argparse
import base64
from io import BytesIO
import json
import logging
import os
from pathlib import Path
import sys
import time
import urllib.request
import hashlib
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from services.vton.engine import Engine,decode_image,encode_image
from services.vton.debug import DebugTrace


def inspect_input(uri):
    raw=base64.b64decode(uri.split(',',1)[1])
    with Image.open(BytesIO(raw)) as image:size=list(image.size)
    return {'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'source_size':size}


def catalog_image(product):
    path=product.get('image') or '/images/collection.jpg'
    with urllib.request.urlopen('http://127.0.0.1:3000'+path) as response:raw=response.read()
    with Image.open(BytesIO(raw)) as source:
        image=source.convert('RGB')
        if not product.get('image'):
            index=product['imageIndex'];width,height=image.width//4,image.height//2
            image=image.crop((index%4*width,index//4*height,(index%4+1)*width,(index//4+1)*height))
        return encode_image(image)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--request',type=Path,default=ROOT/'outputs/outfit-fix-debug/request/upstream-request.json')
    parser.add_argument('--cases',nargs='+',default=['silk-only','tailor-only','silk-tailor','light-dark','tonal-person','insufficient'])
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    logging.basicConfig(level=logging.INFO,format='%(message)s')
    payload=json.loads(args.request.read_text())
    audit=json.loads((args.request.parent/'audit.json').read_text())
    assert audit['top']['productId']=='c06' and audit['bottom']['productId']=='c03'
    for slot in ('top','bottom'):
        assert inspect_input(payload[slot]['garment'])['sha256']==audit[slot]['payloadSha256']
    with urllib.request.urlopen('http://127.0.0.1:3000/api/products') as response:
        catalog={p['id']:p for p in json.load(response)}
    original=decode_image(payload['person'])
    with Image.open(ROOT/'tests/fixtures/vton/person-tonal.jpg') as source:
        tonal=decode_image(encode_image(source.convert('RGB')))
    # Real crop lacks hips/legs: segmentation must reject it before sampling.
    insufficient=original.crop((0,0,original.width,int(original.height*.26)))
    sources={'full':original,'tonal':tonal,'insufficient':insufficient}
    uris={'c06':payload['top']['garment'],'c03':payload['bottom']['garment'],
        'c04':catalog_image(catalog['c04']),'c05':catalog_image(catalog['c05'])}
    cases={'silk-only':('full','c06',None),'tailor-only':('full',None,'c03'),
        'silk-tailor':('full','c06','c03'),'light-dark':('full','c04','c05'),
        'tonal-person':('tonal','c06','c03'),'insufficient':('insufficient','c06','c03')}
    load=time.monotonic();engine=Engine(str(ROOT/'weights'),os.getenv('ATELIER_VTON_DEVICE','mps'))
    summary={'model_load_seconds':round(time.monotonic()-load,3),'cases':{},'visual_quality':'NOT_REVIEWED'}
    summary_path=args.output/'summary.json'
    for name in args.cases:
        person_key,top_id,bottom_id=cases[name]
        directory=args.output/name;trace=DebugTrace(directory)
        person=sources[person_key].copy();person.save(directory/'before.png')
        decode_start=time.monotonic()
        top=decode_image(uris[top_id]) if top_id else None
        bottom=decode_image(uris[bottom_id]) if bottom_id else None
        inputs={'person_size':list(person.size),'top_id':top_id,'bottom_id':bottom_id,
            'top':inspect_input(uris[top_id]) if top_id else None,
            'bottom':inspect_input(uris[bottom_id]) if bottom_id else None,
            'decode_garments_seconds':round(time.monotonic()-decode_start,4)}
        (directory/'inputs.json').write_text(json.dumps(inputs,indent=2))
        print('CASE '+name,flush=True)
        start=time.monotonic()
        try:
            result=engine.generate_outfit(person,top,bottom,debug=trace)
            final=Image.open(BytesIO(base64.b64decode(result['image'].split(',',1)[1]))).convert('RGB')
            final.save(directory/'after.png')
            changed=np.any(np.array(final)!=np.array(person),axis=2)
            region=trace.events['regions']['images']
            masks={slot:np.array(Image.open(directory/region[slot+'-mask']['file']))>0 for slot in ('top','bottom')}
            selected=[slot for slot,id in [('top',top_id),('bottom',bottom_id)] if id]
            union=np.logical_or.reduce([masks[slot] for slot in selected])
            protected=np.array(Image.open(directory/region['protected']['file']))>0
            checks={'outside_edit_pixels_changed':int((changed&~union).sum()),
                'protected_pixels_changed':int((changed&protected).sum())}
            stages=result['inference']['stages']
            if len(stages)==2:
                first=stages[0]['slot']
                stage_file=trace.events[first+'-output']['images']['preserved']['file']
                stage_image=np.array(Image.open(directory/stage_file).convert('RGB'))
                checks['first_item_pixels_overwritten']=int(np.any(stage_image!=np.array(final),axis=2)[masks[first]].sum())
            summary['cases'][name]={'status':'IMAGE_RETURNED_NOT_VISUALLY_ACCEPTED',
                **result['inference'],**checks,'visual_quality':'NOT_REVIEWED'}
        except ValueError as error:
            summary['cases'][name]={'status':'REJECTED','reason':getattr(error,'reason','POSE_DETECTION_FAILED'),
                'detail':str(error),'seconds':round(time.monotonic()-start,3),'visual_quality':'NOT_APPLICABLE'}
        summary_path.write_text(json.dumps(summary,indent=2,ensure_ascii=False))
        print(json.dumps({name:summary['cases'][name]},ensure_ascii=False),flush=True)
    summary['coverage_note']='Full-body clear-waist case is covered by silk-tailor on full fixture; no duplicate GPU run.'
    summary_path.write_text(json.dumps(summary,indent=2,ensure_ascii=False))
    return 0


if __name__=='__main__':raise SystemExit(main())
