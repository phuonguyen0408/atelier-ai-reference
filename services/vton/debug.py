"""Explicit CLI-only evidence writer. Production requests never enable this."""
import json
from pathlib import Path
import numpy as np
from PIL import Image


class DebugTrace:
    def __init__(self, directory):
        self.directory=Path(directory)
        self.directory.mkdir(parents=True,exist_ok=True)
        self.events={}

    def __call__(self, name, values):
        images=values.get('images',{})
        record={key:value for key,value in values.items() if key!='images'}
        stats={}
        for key,image in images.items():
            target=self.directory/(name+'-'+key+'.png')
            image.save(target)
            item={'size':list(image.size),'file':target.name}
            if image.mode=='L':
                array=np.array(image);y,x=np.nonzero(array)
                item.update({'area':int(len(x)),'empty':len(x)==0,
                    'bbox':None if not len(x) else [int(x.min()),int(y.min()),int(x.max())+1,int(y.max())+1]})
            stats[key]=item
        if stats:record['images']=stats
        if 'person' in images:
            person=images['person'].convert('RGB')
            for prefix,top,bottom in [('raw','raw-top','raw-bottom'),('resolved','top-mask','bottom-mask')]:
                if top not in images or bottom not in images:continue
                a=np.array(images[top])>0;b=np.array(images[bottom])>0
                color=np.zeros((*a.shape,3),'uint8');color[a]=[255,70,70];color[b]=[70,110,255];color[a&b]=[255,230,0]
                alpha=((a|b)*120).astype('uint8')
                overlay=Image.fromarray(np.dstack((color,alpha)),'RGBA')
                Image.alpha_composite(person.convert('RGBA'),overlay).convert('RGB').save(self.directory/(name+'-'+prefix+'-overlay.png'))
        self.events[name]=record
        (self.directory/'trace.json').write_text(json.dumps(self.events,indent=2,ensure_ascii=False))
