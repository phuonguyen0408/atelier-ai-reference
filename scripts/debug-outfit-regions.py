"""Export masks and measurements for an explicitly supplied local test photo."""
import argparse
import importlib.util
import json
from pathlib import Path
import sys
import time
import numpy as np
from PIL import Image
import onnxruntime as ort

ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from services.vton.pose import pose_points
from services.vton.regions import clothing_regions
from services.vton.engine import decode_image,encode_image
from services.vton.debug import DebugTrace


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--person',type=Path,required=True)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--baseline',type=Path)
    args=parser.parse_args();trace=DebugTrace(args.output)
    with Image.open(args.person) as original:
        original_size=list(original.size)
        image=decode_image(encode_image(original.convert('RGB')))
    session=ort.InferenceSession(str(ROOT/'weights/dwpose/dw-ll_ucoco_384.onnx'),providers=['CPUExecutionProvider'])
    start=time.monotonic();points=pose_points(image,session)
    pose_seconds=time.monotonic()-start
    if args.baseline:
        spec=importlib.util.spec_from_file_location('baseline_regions',args.baseline)
        baseline=importlib.util.module_from_spec(spec);spec.loader.exec_module(baseline)
        p=np.array([v if v else (0,0) for v in points],float)
        shoulders=(p[5]+p[6])/2;hips=(p[11]+p[12])/2
        top,bottom=baseline.appearance_clothing(image,p,np.linalg.norm(p[5]-p[6]),np.linalg.norm(hips-shoulders),shoulders,hips)
        status='accepted'
        try:baseline.clothing_regions(image.size,points,['top','bottom'],image)
        except ValueError as error:status=str(error)
        trace('before',{'status':status,'raw_overlap_ratio':float((top&bottom).sum()/max(1,min(top.sum(),bottom.sum()))),
            'images':{'person':image,'raw-top':Image.fromarray(top.astype('uint8')*255),
            'raw-bottom':Image.fromarray(bottom.astype('uint8')*255),'raw-overlap':Image.fromarray((top&bottom).astype('uint8')*255)}})
    diagnostic={};start=time.monotonic()
    try:
        clothing_regions(image.size,points,['top','bottom'],image,diagnostics=diagnostic)
        diagnostic['status']='accepted'
    except ValueError as error:
        diagnostic.update({'status':'rejected','reason':getattr(error,'reason','INVALID_POSE'),
            'detail':str(error),'validation':getattr(error,'metrics',{})})
    diagnostic.setdefault('images',{})['person']=image
    trace('after',{**diagnostic,'original_size':original_size,'normalized_size':list(image.size),
        'pose_seconds':pose_seconds,'segmentation_seconds':time.monotonic()-start,'points':points})
    print(json.dumps({k:v for k,v in diagnostic.items() if k not in ('images','points')},indent=2,ensure_ascii=False))
    return 0 if diagnostic['status']=='accepted' else 1


if __name__=='__main__':raise SystemExit(main())
