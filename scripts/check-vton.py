"""Exercise the local Node -> VTON contract with Atelier's generated demo assets."""
import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
import time
import urllib.error
import urllib.request

from PIL import Image


def image_uri(image):
    buffer = BytesIO()
    image.save(buffer, format="JPEG", quality=94)
    return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Explicitly save the generated PNG locally")
    parser.add_argument('--top',default='c04',help='Catalog top ID, or none')
    parser.add_argument('--bottom',default='none',help='Catalog bottom ID, or none')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    with Image.open(root / "tests/fixtures/vton/person.jpg") as source:
        person = image_uri(source.convert("RGB"))
    with urllib.request.urlopen('http://127.0.0.1:3000/api/products') as response:
        catalog=json.load(response)
    payload={'person':person,'consent':True}
    garments=[]
    for slot,id,category in [('top',args.top,'tops'),('bottom',args.bottom,'bottoms')]:
        if id=='none':continue
        product=next((p for p in catalog if p['id']==id and p.get('vtonCategory')==category),None)
        if product is None:parser.error('Invalid '+slot+' product ID')
        path=product.get('image') or '/images/collection.jpg'
        with urllib.request.urlopen('http://127.0.0.1:3000'+path) as response:
            with Image.open(BytesIO(response.read())) as source:
                image=source.convert('RGB')
                if not product.get('image'):
                    index=product.get('imageIndex')
                    if not isinstance(index,int) or not 0<=index<8:parser.error('Missing garment artwork')
                    width,height=image.width//4,image.height//2
                    image=image.crop((index%4*width,index//4*height,(index%4+1)*width,(index//4+1)*height))
                garment=image_uri(image)
        payload[slot]={'productId':id,'garment':garment};garments.append(garment)
    if not garments:parser.error('Select at least one top or bottom')
    request = urllib.request.Request("http://127.0.0.1:3000/api/vton",
        data=json.dumps(payload).encode(),
        headers={"Content-Type":"application/json"})
    print("Testing local inference using generated demo assets; no personal photos.", flush=True)
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=2400) as response:
            result = json.load(response)
        image = result.get("image", "")
        if not image.startswith("data:image/png;base64,") or image in (person,*garments):
            raise ValueError("Missing PNG result or unchanged input returned")
        raw = base64.b64decode(image.split(",", 1)[1], validate=True)
        with Image.open(BytesIO(raw)) as decoded:
            size = decoded.size
            decoded.verify()
        if args.output:
            args.output.write_bytes(raw)
        print(json.dumps({"ok":True, "seconds":round(time.monotonic()-started, 2),
            "bytes":len(raw), "size":size, "visual_quality_verified":False}))
        return 0
    except (urllib.error.URLError, ValueError, OSError) as error:
        # Do not log response bodies or request images.
        print(f"Inference check failed: {type(error).__name__}: {error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
