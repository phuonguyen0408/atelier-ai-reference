import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {validatePhotoRequest} from '../server/photo.mjs';
import {getProduct} from '../public/js/catalog.mjs';
import {server} from '../server/index.mjs';

const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/i2cAAAAASUVORK5CYII=';
const top={productId:'c04',garment:photo}, bottom={productId:'c03',garment:photo}, dress={productId:'c02',garment:photo};
const validate=input=>validatePhotoRequest({person:photo,consent:true,...input},getProduct);

test('top and bottom selection validates independently, with no inferred product IDs',()=>{
  assert.deepEqual(validate({top}).productIds,['c04']);
  assert.deepEqual(validate({bottom}).productIds,['c03']);
  assert.deepEqual(validate({top,bottom}).productIds,['c04','c03']);
  assert.deepEqual(validate({top:null,bottom}).productIds,['c03']);
  assert.deepEqual(validate({dress}).productIds,['c02']);
  for(const input of [{dress,top},{dress,bottom},{dress,top,bottom},{dress:{...dress,productId:'c06'}},{dress:{...dress,garment:'invalid'}},{},{top:null,bottom:null},{top:{...top,productId:'c03'}},
    {bottom:{...bottom,productId:'c04'}},{top:{...top,productId:'c02'}},
    {top:{...top,productId:'r01'}},{top:{...top,productId:'invented'}},
    {top,bottom:{...bottom,garment:'invalid'}},{top:{...top,garment:'invalid'},bottom},
    {top:[]},{top:{}},{top,bottom,consent:false},{top,person:'invalid'},
    {top,productId:'c04',garment:photo}]) {
    assert.throws(()=>validate(input),{status:400});
  }
});

test('existing VTON endpoint forwards each selection and returns a single final image',async t=>{
  const generated='data:image/jpeg;base64,'+(await readFile(new URL('../public/images/products/c04.jpg',import.meta.url))).toString('base64');
  const received=[];
  const warnings=['Ảnh có vùng cơ thể khó nhận diện; kết quả có thể kém chính xác.'];
  const upstream=createServer(async(req,res)=>{
    const chunks=[];for await(const chunk of req) chunks.push(chunk);
    received.push(JSON.parse(Buffer.concat(chunks)));
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({image:generated,inference:{seconds:12.5,warnings}}));
  });
  const original=process.env.VTON_URL;
  t.after(async()=>{
    await Promise.all([upstream,server].map(s=>new Promise(resolve=>s.close(resolve))));
    if(original===undefined)delete process.env.VTON_URL;else process.env.VTON_URL=original;
  });
  upstream.listen(0,'127.0.0.1');server.listen(0,'127.0.0.1');
  await Promise.all([once(upstream,'listening'),once(server,'listening')]);
  process.env.VTON_URL='http://127.0.0.1:'+upstream.address().port;
  for(const selection of [{top},{bottom},{top,bottom},{dress}]) {
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/vton',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({person:photo,consent:true,...selection}),
    });
    assert.equal(response.status,200);assert.deepEqual(await response.json(),{image:generated,inference:{seconds:12.5,warnings}});
    const expected={person:photo};
    for(const slot of Object.keys(selection))expected[slot]={garment:photo};
    assert.deepEqual(received.at(-1),expected);
  }
});
