import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,rm} from 'node:fs/promises';
import {openStore} from '../server/store.mjs';
import {rateLimit} from '../server/limits.mjs';
import {authenticated} from '../server/admin-key.mjs';

test('durable order, retry without double reservation, cancel once, inventory compare-and-set',async () => {
  const dir=await mkdtemp(join(tmpdir(),'atelier-order-test-'));
  const file=join(dir,'store.sqlite');
  let store=openStore(file);
  try {
    const units=()=>store.catalog()[0].variants[0].stock;
    const original=units(), request=randomUUID(), items=[{key:'r01',quantity:2}];
    const order=store.place(items,request);
    assert.equal(units(),original-2);
    assert.deepEqual(store.place(items,request),order);
    assert.throws(()=>store.place([{key:'r01',quantity:1}],request),e=>e.status===409);
    assert.throws(()=>store.place([...items,{key:'unknown',quantity:1}]));
    assert.equal(units(),original-2);
    store.close();store=openStore(file);
    assert.deepEqual(store.orders(),[order]);
    const sku=order.lines[0].sku;
    assert.throws(()=>store.setStock({sku,previous:original,units:0}),e=>e.status===409);
    store.setStatus({id:order.id,status:'cancelled'});
    store.setStatus({id:order.id,status:'cancelled'});
    assert.equal(units(),original);
    store.setStock({sku,previous:original,units:20});
    assert.equal(store.place([{key:'r01',quantity:18}]).lines[0].quantity,18);
  } finally {store.close();await rm(dir,{recursive:true,force:true});}
});

test('private admin authorization and independent expiring request limits',()=>{
  assert.equal(authenticated('Bearer abc','abc'),true);
  assert.equal(authenticated('Bearer xyz','abc'),false);
  assert.equal(authenticated(undefined,''),false);
  let now=0;
  const check=rateLimit(()=>now);
  for(let i=0;i<6;i++)assert.equal(check('loopback','vton'),0);
  assert.equal(check('loopback','vton'),60);
  assert.equal(check('loopback','stylist'),0);
  now=60000;
  assert.equal(check('loopback','vton'),0);
});
