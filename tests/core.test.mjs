import test from 'node:test';import assert from 'node:assert/strict';import {normalizeProfile,localStylist,validatePicks,recommend} from '../server/stylist.mjs';import {GestureGate} from '../public/js/gesture.mjs';import {addFitting,changeCart,total,readState} from '../public/js/state.mjs';import {server} from '../server/index.mjs';

test('Stylist only contacts Gemini after explicit boolean consent', async t => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
  });
  process.env.GEMINI_API_KEY = 'unused-test-fixture';
  process.env.GEMINI_MODEL = 'fixture-model';

  const fetchFixture = t.mock.method(globalThis, 'fetch', async () => Response.json({
    candidates: [{content: {parts: [{text: JSON.stringify({
      message: 'Gợi ý kiểm thử',
      picks: [{id: 'r01', reason: 'Phù hợp'}, {id: 'made-up'}, {id: 'r02'}],
    })}]}}],
  }));

  const profile = {need: 'Đi làm', budget: 700000};
  assert.equal((await recommend(profile)).mode, 'demo');
  assert.equal((await recommend({...profile, consent: 'true'})).mode, 'demo');
  assert.equal(fetchFixture.mock.callCount(), 0);

  const result = await recommend({...profile, consent: true});
  assert.equal(fetchFixture.mock.callCount(), 1);
  assert.equal(result.mode, 'gemini');
  assert.deepEqual(result.picks.map(pick => pick.id), ['r01']);
});
test('Stylist carries a VND budget into follow-ups and ignores descriptions of item count', () => {
  const history = ['Đi tiệc, ngân sách khoảng 1.500.000 đồng'];
  assert.equal(normalizeProfile({need: 'Thêm màu bạc', history}).budget, 1500000);
  assert.equal(normalizeProfile({need: 'Giữ bộ dưới 2 món', history}).budget, 1500000);
  assert.equal(normalizeProfile({need: 'Dưới 1,2 triệu', history}).budget, 1200000);
  assert.equal(normalizeProfile({need: 'Ngân sách 0', history}).budget, 0);
});
test('profile validation and budget-limited local picks',()=>{assert.throws(()=>normalizeProfile({need:' '}));assert.throws(()=>normalizeProfile({need:'x',height:-1}));const p=normalizeProfile({need:'đi làm',budget:1000000});const result=localStylist(p);assert.equal(result.mode,'demo');assert.ok(result.picks.length);assert.ok(result.picks.length<=4);assert.equal(localStylist(normalizeProfile({need:'x',budget:0})).picks.length,0);});
test('Gemini IDs, duplicates, budget',()=>{const r=validatePicks({message:'',picks:[{id:'made-up'},{id:'r01'},{id:'r01'},{id:'r02'}]}, {budget:700000});assert.deepEqual(r.picks.map(x=>x.id),['r01']);});
test('cart and fitting state',()=>{const s=readState({getItem:()=>'{"cart":{"bad":2,"r01":1},"fitting":["r01","bad"]}'});changeCart(s,'r01',1);addFitting(s,'r01');assert.equal(total(s),1380000);assert.deepEqual(s.fitting,['r01']);changeCart(s,'r01',-2);assert.equal(total(s),0);});
test('gesture hold, cooldown and neutral release', () => {
  const gate = new GestureGate();
  assert.equal(gate.update('Open_Palm', .9, 0), null);
  assert.equal(gate.update('Open_Palm', .9, 699), null);
  assert.equal(gate.update('Open_Palm', .9, 700), 'next');
  assert.equal(gate.update('Victory', .9, 800), null);
  assert.equal(gate.update('Victory', .9, 2200), null);
  gate.update('', 0, 2300);
  gate.update('Victory', .9, 2400);
  assert.equal(gate.update('Victory', .9, 3100), 'prev');
  gate.update('', 0, 3200);
  gate.update('Thumb_Up', .9, 3300);
  assert.equal(gate.update('Thumb_Up', .9, 4000), null);
  assert.equal(gate.update('Thumb_Up', .9, 4400), 'capture');
});
test('HTTP local integration',async()=>{const key=process.env.GEMINI_API_KEY,vton=process.env.VTON_URL;delete process.env.GEMINI_API_KEY;delete process.env.VTON_URL;await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;try{assert.equal((await fetch(url+'/')).status,200);assert.equal((await fetch(url+'/js/app.mjs')).status,200);assert.equal((await fetch(url+'/.env')).status,404);const list=await (await fetch(url+'/api/products')).json();assert.equal(new Set(list.map(x=>x.category)).size,5);const post=(path,data)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const r=await post('/api/stylist',{need:'hẹn hò',budget:2000000});assert.equal(r.status,200);assert.equal((await r.json()).mode,'demo');assert.equal((await post('/api/stylist',{need:''})).status,400);assert.equal((await post('/api/vton',{})).status,503);}finally{await new Promise(r=>server.close(r));if(key!==undefined)process.env.GEMINI_API_KEY=key;if(vton!==undefined)process.env.VTON_URL=vton;}});
