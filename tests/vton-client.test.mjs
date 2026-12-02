import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {postVton} from '../server/vton-client.mjs';

test('VTON client waits for delayed headers within its deadline and enforces timeout', async () => {
  const server = createServer((request, response) => {
    request.resume();
    const timer = setTimeout(() => {response.end(JSON.stringify({ready: true}));}, 100);
    response.on('close', () => clearTimeout(timer));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const url = new URL('http://127.0.0.1:' + server.address().port + '/try-on');
    const result = await postVton(url, {category: 'tops'}, {timeoutMs: 2000});
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), {ready: true});
    await assert.rejects(postVton(url, {}, {timeoutMs: 10}), {name: 'AbortError'});
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('VTON client bounds response bytes even before parsing JSON', async () => {
  const server = createServer((request, response) => {request.resume();response.end('x'.repeat(100));});
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await assert.rejects(postVton(new URL('http://127.0.0.1:' + server.address().port), {},
      {timeoutMs: 2000, maxBytes: 64}), /too large/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
