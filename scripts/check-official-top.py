"""One-shot official tops acceptance runner; never called by the website."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import torch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services.vton.official_top import OfficialTopAdapter
case = Path('outputs/gold-cutout-case')
out = case/'official-top-integrated'
out.mkdir(exist_ok=True)
with (out/'inference-started.json').open('x') as f:
    json.dump({'seed':42,'steps':30,'category':'tops','garment_photo_type':'flat-lay','segmentation_free':True,'dtype':'bfloat16','device':'mps'}, f)
person = Image.open(case/'person.png').convert('RGB')
garment = Image.open(case/'garment.png').convert('RGB')
def debug(event, values):
    for name, image in values['images'].items():
        image.save(out/(name+'.png'))
adapter = OfficialTopAdapter('weights', 'mps', torch.bfloat16)
final, metrics = adapter.generate(person, garment, debug=debug)
protected = np.asarray(Image.open(out/'protected.png')) > 0
lower = np.asarray(Image.open(out/'lower.png')) > 0
changed = np.any(np.asarray(person)!=np.asarray(final),axis=2)
metrics.update(protected_pixels_changed=int(np.sum(changed & protected)),lower_pixels_changed=int(np.sum(changed & lower)))
(out/'metrics.json').write_text(json.dumps(metrics,indent=2))
images = [Image.open(case/'before/final.png').convert('RGB'), Image.open(out/'raw-aligned.png').convert('RGB'), final]
canvas = Image.new('RGB',(person.width*3,person.height+28),'white')
for i,(img,label) in enumerate(zip(images,['Atelier baseline','Official raw','Official + semantic composition'])):
    canvas.paste(img,(i*person.width,28)); ImageDraw.Draw(canvas).text((i*person.width+5,7),label,fill='black')
canvas.save(out/'comparison.png')
box=(155,570,430,770)
crop = Image.new('RGB',((box[2]-box[0])*3,box[3]-box[1]))
for i,img in enumerate(images):crop.paste(img.crop(box),(i*(box[2]-box[0]),0))
crop.save(out/'waist-hip-100pct.png')
print(json.dumps(metrics))
