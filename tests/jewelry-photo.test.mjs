import test from 'node:test';
import assert from 'node:assert/strict';
import {jewelryBindings,supportedJewelry,fingers} from '../public/js/jewelry-photo-geometry.mjs';
import {createPhotoJewelryProcessor,decodeJewelryPhoto} from '../public/js/jewelry-photo.mjs';
import {getProduct} from '../public/js/catalog.mjs';

function fixture() {
  const hand=Array.from({length:21},()=>({x:.5,y:.6,z:0}));
  hand[0]={x:.5,y:.73,z:0};
  for(const [base,x] of [[1,.33],[5,.39],[9,.48],[13,.57],[17,.66]]) {
    for(let i=0;i<4;i++)hand[base+i]={x:x-(base===1?i*.035:0),y:.57-i*.095,z:-i*.006};
  }
  const pose=[];for(const [i,x,y] of [[13,.5,.99],[15,.5,.73],[11,.19,.64],[12,.81,.64]])pose[i]={x,y,z:0,visibility:.99};
  const face=[];for(const [i,x,y] of [[234,.35,.3],[454,.65,.3],[152,.5,.46],[1,.5,.30]])face[i]={x,y,z:0};
  return {hands:[hand],pose,face};
}
function transform(frame,scale,angle=0) {
  const convert=p=>{
    if(!p)return p;const x=(p.x-.5)*scale,y=(p.y-.5)*scale;
    return {...p,x:.5+x*Math.cos(angle)-y*Math.sin(angle),y:.5+x*Math.sin(angle)+y*Math.cos(angle),z:(p.z??0)*scale};
  };
  return {...frame,hands:frame.hands.map(h=>h.map(convert)),pose:frame.pose.map(convert),face:frame.face.map(convert)};
}
function assertBasis(match) {
  assert.ok(match.size>0);assert.ok(match.position.every(Number.isFinite));
  for(const vector of match.basis)assert.ok(Math.abs(Math.hypot(...vector)-1)<1e-8);
  assert.ok(Math.abs(match.basis[0].reduce((s,v,i)=>s+v*match.basis[1][i],0))<1e-8);
}

test('photo rings follow each finger, hand scale and in-plane rotations with orthogonal 3D frames',()=>{
  const frame=fixture();
  for(const finger of Object.keys(fingers)) for(const scale of [.6,1]) for(const angle of [0,.6,1.2]) {
    const match=jewelryBindings('ring',transform(frame,scale,angle),{finger},1.5)[0];assertBasis(match);
    assert.equal(match.occluder.kind,'finger');
  }
  const a=jewelryBindings('ring',frame,{finger:'ring'})[0],b=jewelryBindings('ring',transform(frame,.5),{finger:'ring'})[0];
  assert.ok(Math.abs(a.size/b.size-2)<1e-8);
  assert.notDeepEqual(jewelryBindings('ring',frame,{finger:'index'})[0].position,a.position);
  const palm=jewelryBindings('ring',frame,{surface:'palm'})[0];assert.ok(palm.basis[1][2]<0&&a.basis[1][2]>0);
  assert.throws(()=>jewelryBindings('ring',{},{}),/bàn tay/);
  frame.hands[0][15]={...frame.hands[0][13]};assert.throws(()=>jewelryBindings('ring',frame,{}),/gập/);
});

test('hand selection is spatial and bracelet requires a matching forearm, never a guessed axis',()=>{
  const frame=fixture();frame.hands.unshift(frame.hands[0].map(p=>({...p,x:p.x-.18})));
  assert.ok(jewelryBindings('ring',frame,{hand:'left-image'})[0].position[0]<jewelryBindings('ring',frame,{hand:'right-image'})[0].position[0]);
  const normal=fixture();
  for(const scale of [.6,1])for(const angle of [0,Math.PI/4,Math.PI/2])for(const surface of ['back','palm']) {
    const match=jewelryBindings('bracelet',transform(normal,scale,angle),{surface})[0];assertBasis(match);assert.equal(match.occluder.kind,'wrist');
  }
  assert.throws(()=>jewelryBindings('bracelet',{...normal,pose:[]}),/cẳng tay/);
  normal.pose[15].x=.1;assert.throws(()=>jewelryBindings('bracelet',normal),/cẳng tay/);
});

test('finger and wrist width change scale without moving the chosen finger base',()=>{
  const narrow=fixture(),wide=fixture();
  for(const [i,delta] of [[9,-.025],[17,.025]])wide.hands[0][i].x+=delta;
  assert.ok(jewelryBindings('ring',wide)[0].size>jewelryBindings('ring',narrow)[0].size);
  wide.hands[0][5].x-=.04;
  assert.ok(jewelryBindings('bracelet',wide)[0].size>jewelryBindings('bracelet',narrow)[0].size);
});

test('necklace uses face and both shoulders, rejects hair coverage and unsupported turn',()=>{
  const frame=fixture();const options={clearNeckline:true};
  const a=jewelryBindings('necklace',frame,options)[0];assertBasis(a);
  const b=jewelryBindings('necklace',transform(frame,.6,.12),options)[0];assertBasis(b);assert.ok(a.size>b.size);
  assert.throws(()=>jewelryBindings('necklace',frame),/tóc/);
  assert.throws(()=>jewelryBindings('necklace',{...frame,pose:[]},options),/hai vai/);
  frame.face[1].x=.64;assert.throws(()=>jewelryBindings('necklace',frame,options),/xoay/);
});

test('earrings require visible lobe confirmation and reject cheek, missing and far-side anchors',()=>{
  const frame=fixture();const anchors={left:{x:.33,y:.36},right:{x:.67,y:.36}};
  assert.equal(jewelryBindings('earrings',frame,{anchors}).length,2);
  assert.equal(jewelryBindings('earrings',frame,{anchors,ears:'left'}).length,1);
  assert.throws(()=>jewelryBindings('earrings',frame),/dái tai/);
  assert.throws(()=>jewelryBindings('earrings',frame,{anchors:{...anchors,left:{x:.45,y:.36}}}),/má/);
  frame.face[1].x=.59;
  assert.throws(()=>jewelryBindings('earrings',frame,{anchors,ears:'right'}),/khuất/);
  assert.equal(jewelryBindings('earrings',frame,{anchors,ears:'left'}).length,1);
  frame.face[1].x=.41;
  assert.throws(()=>jewelryBindings('earrings',frame,{anchors,ears:'left'}),/khuất/);
  assert.equal(jewelryBindings('earrings',frame,{anchors,ears:'right'}).length,1);
});

test('only calibrated SKU/model pairs are enabled, clothing is never accepted',()=>{
  for(const id of ['r01','r02','b01','n01','e01'])assert.equal(supportedJewelry(getProduct(id)),true);
  for(const id of ['r03','b02','n02','e02','c01','c02','c03'])assert.equal(supportedJewelry(getProduct(id)),false);
  assert.equal(supportedJewelry({...getProduct('r01'),model:'/models/other.glb'}),false);
});

test('Hand/Face unset confidence fields do not masquerade as occlusion; Pose confidence remains required',()=>{
  const frame=fixture();frame.hands[0]=frame.hands[0].map(p=>({...p,visibility:0,presence:0}));
  frame.face=frame.face.map(p=>p&&({...p,visibility:0,presence:0}));
  assert.equal(jewelryBindings('ring',frame).length,1);
  assert.equal(jewelryBindings('necklace',frame,{clearNeckline:true}).length,1);
  frame.pose[11].visibility=0;
  assert.throws(()=>jewelryBindings('necklace',frame,{clearNeckline:true}),/hai vai/);
});

test('still processor caches detections and renderer, propagates failures, and disposes pending work',async()=>{
  let detects=0,loads=0,closes=0;const image={width:400,height:400};
  const processor=createPhotoJewelryProcessor({trackerFactory:()=>({detect:async()=>{detects++;return {...fixture(),timings:{landmarkDetectionMs:2}};},close:()=>closes++}),
    rendererFactory:async()=>{loads++;return {render:async()=>({blob:new Blob(['test-only']),timings:{renderMs:1}}),close:()=>closes++};}});
  await processor.process(image,getProduct('r01'));
  const second=await processor.process(image,getProduct('r02'),{finger:'index'});
  assert.equal(detects,1);assert.equal(loads,1);assert.equal(second.timings.landmarkCacheHit,true);
  await assert.rejects(processor.process(image,getProduct('c01')),/GLB riêng/);
  processor.close();await new Promise(resolve=>setImmediate(resolve));assert.equal(closes,2);
  await assert.rejects(processor.process(image,getProduct('r01')),/đóng/);
  const failed=createPhotoJewelryProcessor({trackerFactory:()=>({detect:async()=>{throw Error('model download failed');},close(){}})});
  await assert.rejects(failed.process(image,getProduct('r01')),/download/);failed.close();
});

test('input rejects invalid size, MIME and spoofed signatures before image decode',async()=>{
  for(const file of [undefined,new File(['x'],'x.gif',{type:'image/gif'}),new File([new Uint8Array(5_000_001)],'x.png',{type:'image/png'}),new File(['not a png'],'x.png',{type:'image/png'})])
    await assert.rejects(decodeJewelryPhoto(file));
});
