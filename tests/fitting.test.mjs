import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {tryOnBindings} from '../public/js/ar-placement.mjs';
import {CameraStudio} from '../public/js/camera.mjs';
import {GestureControls, handGesture, pointerCoordinates} from '../public/js/gesture.mjs';
import {products} from '../public/js/catalog.mjs';
import {server} from '../server/index.mjs';

const spot = (x, y, z = 0) => ({x, y, z});

test('GLBs have PBR materials and the top includes a valid skin', async () => {
  for (const product of products.filter(product => product.model)) {
    const bytes = await readFile(new URL('../public' + product.model, import.meta.url));
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const size = bytes.readUInt32LE(12);
    assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
    const model = JSON.parse(bytes.toString('utf8', 20, 20 + size));
    assert.equal(bytes.readUInt32LE(20 + size), model.buffers[0].byteLength);
    assert.ok(model.accessors.every(accessor => accessor.count > 0));
    assert.ok(model.materials.every(item => item.pbrMetallicRoughness));
    if (product.category === 'clothing') {
      assert.equal(model.skins[0].joints.length, product.vtonCategory === 'tops' ? 5 : 6);
      assert.ok(model.meshes.every(mesh => Number.isInteger(mesh.primitives[0].attributes.JOINTS_0)));
    }
  }
});

test('category anchors require landmarks and preserve centered axes', () => {
  const hand = [];
  hand[0] = spot(.5, .75);
  hand[5] = spot(.35, .53);
  hand[9] = spot(.43, .51);
  hand[13] = spot(.50, .51);
  hand[14] = spot(.50, .40);
  hand[17] = spot(.60, .54);
  const face = [];
  face[1] = spot(.5, .39);
  face[234] = spot(.41, .41);
  face[454] = spot(.59, .41);
  face[152] = spot(.5, .57);
  const pose = [];
  pose[11] = spot(.28, .67);
  pose[12] = spot(.72, .67);
  pose[13] = spot(.20, .77);
  pose[14] = spot(.79, .77);
  pose[15] = spot(.15, .87);
  pose[16] = spot(.84, .87);
  const frame = {hand, face, pose};
  for (const category of ['ring', 'bracelet', 'necklace', 'earrings', 'clothing']) assert.deepEqual(tryOnBindings(category, {}, 1), []);
  const [ring] = tryOnBindings('ring', frame, 1.5);
  assert.equal(ring.position[0], 0);
  assert.ok(ring.basis.every(axis => Math.abs(Math.hypot(...axis) - 1) < 1e-6));
  assert.ok(tryOnBindings('bracelet', frame, 1)[0].size > ring.size);
  assert.ok(Math.abs(tryOnBindings('necklace', frame, 1)[0].position[0]) < 1e-6);
  const earrings = tryOnBindings('earrings', frame, .66);
  assert.equal(earrings.length, 2);
  assert.ok(earrings[0].position[0] < 0 && earrings[1].position[0] > 0);
  const [garment] = tryOnBindings('clothing', frame, 1);
  assert.ok(garment.limbs.leftUpperArm[0] < 0 && garment.limbs.rightForearm[0] > 0);
});

test('landmark gesture and letterboxed pointer are derived from visible coordinates', () => {
  const hand = [];
  hand[0] = spot(.54, .87);
  for (const [finger, x] of [[1, .34], [5, .45], [9, .52], [13, .59], [17, .66]]) {
    for (let level = 0; level < 4; level++) hand[finger + level] = spot(x, .63 - .065 * level);
  }
  assert.equal(handGesture(hand), 'Open_Palm');
  for (const base of [13, 17]) {
    const {x} = hand[base];
    hand[base + 2] = spot(x + .03, .60);
    hand[base + 3] = spot(x + .06, .66);
  }
  assert.equal(handGesture(hand), 'Victory');
  assert.equal(handGesture(undefined), '');
  assert.deepEqual(pointerCoordinates(spot(.25, .25), 1000, 1000, 1600, 800, true), {x: 750, y: 375});
  assert.deepEqual(pointerCoordinates(spot(.25, .25), 1000, 1000, 1600, 800, false), {x: 250, y: 375});
  assert.deepEqual(pointerCoordinates(spot(.25, .25), 1000, 1000, 800, 1600, true), {x: 625, y: 250});
});

test('gesture controls need explicit arming and emit one swipe before release', () => {
  const controls = new GestureControls();
  const move = (pose, time, x, y = .5) => controls.update(pose, time, x == null ? null : {x, y});
  assert.equal(move('Thumb_Up', 0), null);
  assert.equal(move('Thumb_Up', 900), null);
  move('Open_Palm', 1000, .3);
  move('Open_Palm', 1600, .3);
  assert.equal(controls.armed, false);
  move('Open_Palm', 1700, .3);
  assert.equal(controls.armed, true);
  move('Open_Palm', 1800, .3);
  assert.equal(move('Open_Palm', 1950, .50), 'next');
  assert.equal(move('Open_Palm', 2080, .80), null);
  assert.equal(move('Thumb_Up', 2200), null);
  assert.equal(move('Thumb_Up', 3100), null);
  move('', 3250);
  move('Thumb_Up', 3300);
  assert.equal(move('Thumb_Up', 4000), 'capture');
  move('Closed_Fist', 4250);
  move('Closed_Fist', 4950);
  assert.equal(controls.armed, false);
});

test('leaving camera during permission wait stops a later stream and requests no audio', async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalCancel = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');
  t.after(() => {
    Object.defineProperty(globalThis, 'navigator', original);
    if (originalCancel) Object.defineProperty(globalThis, 'cancelAnimationFrame', originalCancel);
    else delete globalThis.cancelAnimationFrame;
  });
  let accept;
  const video = {srcObject: null, play: async () => assert.fail('Cancelled camera played')};
  const track = {stopped: false, stop() { this.stopped = true; }};
  let constraints;
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {mediaDevices: {
    getUserMedia(options) {
      constraints = options;
      return new Promise(resolve => { accept = resolve; });
    },
  }}});
  globalThis.cancelAnimationFrame = () => {};
  const studio = new CameraStudio({
    video, canvas: {width: 0}, placeholder: {hidden: false},
    onStatus() {}, onAction() {}, onMirror() {}, getProducts: () => [],
  });
  const opening = studio.start('environment');
  studio.stop();
  accept({getTracks: () => [track]});
  await opening;
  assert.equal(track.stopped, true);
  assert.equal(video.srcObject, null);
  assert.equal(constraints.audio, false);
  assert.equal(constraints.video.facingMode.ideal, 'environment');
});

test('photo proxy requires consent and rejects a service that echoes the original', async t => {
  const original = process.env.VTON_URL;
  const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/i2cAAAAASUVORK5CYII=';
  let calls = 0;
  const upstream = createServer(async (req, res) => {
    for await (const data of req) assert.ok(data.length);
    calls++;
    res.writeHead(200, {'Content-Type': 'application/json'});
    res.end(JSON.stringify({image: photo}));
  });
  t.after(async () => {
    await Promise.all([upstream, server].map(service => new Promise(resolve => service.close(resolve))));
    if (original === undefined) delete process.env.VTON_URL;
    else process.env.VTON_URL = original;
  });
  upstream.listen(0, '127.0.0.1');
  server.listen(0, '127.0.0.1');
  await Promise.all([once(upstream, 'listening'), once(server, 'listening')]);
  process.env.VTON_URL = 'http://127.0.0.1:' + upstream.address().port;
  const payload = {productId: 'c01', person: photo, garment: photo};
  const submit = data => fetch('http://127.0.0.1:' + server.address().port + '/api/vton', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
  });
  assert.equal((await submit(payload)).status, 400);
  assert.equal((await submit({...payload, productId: 'r01', consent: true})).status, 400);
  assert.equal((await fetch('http://127.0.0.1:' + server.address().port + '/api/vton', {
    method: 'POST', headers: {'Content-Type': 'application/json', Origin: 'https://fixture.invalid'},
    body: JSON.stringify({...payload, consent: true}),
  })).status, 403);
  assert.equal(calls, 0);
  const response = await submit({...payload, consent: true});
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /ảnh thử mới/);
  assert.equal(calls, 1);
});
