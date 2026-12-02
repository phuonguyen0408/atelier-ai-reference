"""Explicit GPU acceptance using audited catalog bytes, never auto-PASS quality."""
import argparse,base64,hashlib,json,logging,os,sys,time
from io import BytesIO
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from services.vton.engine import Engine,decode_image
from services.vton.debug import DebugTrace


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--cases',nargs='+',default=['dress','bottom','top-bottom'])
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    logging.basicConfig(level=logging.INFO,format='%(message)s')
    request_root=ROOT/'outputs/photo-categories/request'
    payload=json.loads((request_root/'upstream-request.json').read_text())
    dress_payload=json.loads((request_root/'dress-upstream-request.json').read_text())
    decode_started=time.monotonic()
    person=decode_image(payload['person'])
    garments={slot:decode_image(uri) for slot,uri in [('top',payload['top']['garment']),('bottom',payload['bottom']['garment']),('dress',dress_payload['dress']['garment'])]}
    decode_seconds=time.monotonic()-decode_started
    for slot,image in garments.items():image.save(args.output/(slot+'-garment.png'))
    person.save(args.output/'person.png')
    load=time.monotonic();engine=Engine(str(ROOT/'weights'),os.getenv('ATELIER_VTON_DEVICE','mps'))
    summary={'model_load_seconds':round(time.monotonic()-load,4),'preprocessing_seconds':round(decode_seconds,4),
        'device':str(engine.device),'dtype':str(engine.dtype),'steps':engine.steps,'cases':{},'visual_quality':'NOT_REVIEWED'}
    for case in args.cases:
        print('CASE '+case,flush=True);trace=DebugTrace(args.output/case)
        started=time.monotonic()
        try:
            if case=='dress':result=engine.generate_dress(person,garments['dress'],debug=trace)
            elif case in ('top','bottom','top-bottom','bottom-top'):
                result=engine.generate_outfit(person,garments['top'] if case!='bottom' else None,
                    garments['bottom'] if case!='top' else None,order=case if '-' in case else 'bottom-top',debug=trace)
            else:raise ValueError('Unknown case '+case)
            image=Image.open(BytesIO(base64.b64decode(result['image'].split(',',1)[1]))).convert('RGB')
            directory=args.output/case;image.save(directory/'after.png');person.save(directory/'before.png')
            events=trace.events
            regions=events['dress-regions' if case=='dress' else 'regions']['images']
            slots=['dress'] if case=='dress' else ['top'] if case=='top' else ['bottom'] if case=='bottom' else ['top','bottom']
            masks={slot:np.array(Image.open(directory/regions[slot+'-mask']['file']))>0 for slot in slots}
            union=np.logical_or.reduce(list(masks.values()));changed=np.any(np.array(image)!=np.array(person),axis=2)
            protected=np.array(Image.open(directory/regions['protected']['file']))>0
            metrics={'outside_edit_pixels_changed':int((changed&~union).sum()),'protected_pixels_changed':int((changed&protected).sum())}
            if len(slots)==2:
                first=result['inference']['stages'][0]['slot']
                intermediate=np.array(Image.open(directory/events[first+'-output']['images']['preserved']['file']))
                metrics['first_item_mask_pixels_overwritten']=int(np.any(intermediate!=np.array(image),axis=2)[masks[first]].sum())
            summary['cases'][case]={'status':'IMAGE_RETURNED_NOT_VISUALLY_ACCEPTED',**result['inference'],**metrics,
                'after_sha256':hashlib.sha256((directory/'after.png').read_bytes()).hexdigest(),'visual_quality':'NOT_REVIEWED'}
        except ValueError as error:
            summary['cases'][case]={'status':'REJECTED','reason':getattr(error,'reason','VALIDATION_FAILED'),
                'detail':str(error),'seconds':round(time.monotonic()-started,4)}
        (args.output/'summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
        print(json.dumps({case:summary['cases'][case]},ensure_ascii=False),flush=True)


if __name__=='__main__':main()
