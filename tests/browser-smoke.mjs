import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {once} from 'node:events';
import {access, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {server} from '../server/index.mjs';

async function findBrowser() {
  const defaults = process.platform === 'win32'
    ? [
        join(process.env.ProgramFiles ?? 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
        join(process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const candidates = process.env.ATELIER_BROWSER ? [process.env.ATELIER_BROWSER] : defaults;
  for (const candidate of candidates) {
    if (await access(candidate).then(() => true, () => false)) return candidate;
  }
  throw new Error('Set ATELIER_BROWSER to the absolute path of Chrome, Edge or Chromium.');
}

async function discoverPage(profile, browser) {
  const deadline = Date.now() + 12000;
  let lastError;
  while (Date.now() < deadline && browser.exitCode === null) {
    try {
      const [port] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/);
      const response = await fetch('http://127.0.0.1:' + Number(port) + '/json/list', {
        signal: AbortSignal.timeout(1000),
      });
      const page = (await response.json()).find(target => target.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch (err) {
      lastError = err;
    }
    await delay(100);
  }
  throw new Error('Chromium DevTools did not become reachable on loopback.', {cause: lastError});
}

async function connect(url) {
  const socket = new WebSocket(url);
  try {
    await once(socket, 'open', {signal: AbortSignal.timeout(5000)});
  } catch (err) {
    socket.close();
    throw err;
  }
  let id = 0;
  // Commands are issued sequentially. Events and older replies are ignored.
  async function send(method, params = {}) {
    const requestId = ++id;
    const signal = AbortSignal.timeout(12000);
    const reply = waitFor(message => message.id === requestId, signal);
    socket.send(JSON.stringify({id: requestId, method, params}));
    const message = await reply;
    if (message.error) throw new Error(method + ': ' + message.error.message);
    return message.result;
  }
  function waitFor(matches, signal = AbortSignal.timeout(12000)) {
    return new Promise((resolvePromise, reject) => {
      const cleanup = () => {
        socket.removeEventListener('message', receive);
        signal.removeEventListener('abort', expire);
      };
      const receive = event => {
        const message = JSON.parse(event.data);
        if (!matches(message)) return;
        cleanup();
        resolvePromise(message);
      };
      const expire = () => {
        cleanup();
        reject(signal.reason);
      };
      socket.addEventListener('message', receive);
      signal.addEventListener('abort', expire, {once: true});
    });
  }
  return {socket, send, waitFor: method => waitFor(message => message.method === method)};
}

function checkPage() {
  window.smoke = {
    check(condition, label) {
      if (!condition) throw new Error(label);
    },
    get(selector) {
      const node = document.querySelector(selector);
      this.check(node, 'Missing element ' + selector);
      return node;
    },
    text(selector) {
      return this.get(selector).textContent;
    },
    async waitFor(read, label) {
      const deadline = performance.now() + 5000;
      while (performance.now() < deadline) {
        const match = read();
        if (match) return match;
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      throw new Error('Timed out: ' + label);
    },
  };
}

async function shopAndStyle() {
  const {smoke: ui} = window;
  const catalog = await fetch('/api/products').then(response => response.json());
  const prices = new Map(catalog.map(({id, price}) => [id, price]));
  ui.check(ui.text('#catalog-results').startsWith(String(catalog.length)), 'Catalog did not count all products');
  ui.check(document.querySelectorAll('#products article').length === 6, 'Catalog first page');
  ui.check(ui.get('.hero img').naturalWidth > 0, 'Editorial asset unavailable');
  ui.get('[data-page="2"]').click();
  ui.check(document.querySelectorAll('#products article').length === 6, 'Catalog second page');  // second page also shows 6 items (or fewer if last page)
  const query = ui.get('#catalog-query');
  query.value = 'aureole';
  query.dispatchEvent(new Event('input', {bubbles: true}));
  ui.check(document.querySelectorAll('#products article').length === 1, 'Search by product name');
  query.value = '';
  query.dispatchEvent(new Event('input', {bubbles: true}));
  ui.get('[data-filter="ring"]').click();
  ui.check(document.querySelectorAll('#products article').length === catalog.filter(p => p.category === 'ring').length, 'Ring filter');
  ui.get('#products [data-cart="r01"]').click();
  ui.get('#products [data-fit="r01"]').click();
  ui.get('#cart-items [data-delta="1"]').click();
  ui.check(ui.text('#cart-count') === '2', 'Cart quantity');
  const currency = new Intl.NumberFormat('vi-VN', {style: 'currency', currency: 'VND'});
  ui.check(ui.text('#cart-total') === currency.format(2 * prices.get('r01')), 'Cart total');
  ui.get('#products [data-favorite="r01"]').click();
  ui.get('button[data-collection="favorites"]').click();
  ui.check(document.querySelectorAll('#products article').length === 1, 'Wishlist filter');
  ui.get('#products [data-detail="r01"]').click();
  ui.check(ui.get('#product-detail').open, 'Product detail did not open');
  ui.get('#detail-variant').value = '2';
  ui.get('#detail-variant').dispatchEvent(new Event('change', {bubbles: true}));
  ui.get('#detail-add').click();
  ui.get('#detail-close').click();
  ui.check(ui.get('[data-cart-variant="r01:2"]').value === '2', 'Variant cart line');
  ui.get('#checkout').click();
  await ui.waitFor(() => ui.text('#checkout-status').includes('Đơn hàng mô phỏng ATL-'), 'Simulated checkout');
  ui.check(ui.text('#checkout-status').includes(currency.format(3 * prices.get('r01'))), 'Validated checkout total');

  const budget = 2000000;
  ui.get('[name="need"]').value = 'Đi làm, thích tối giản';
  ui.get('[name="budget"]').value = String(budget);
  ui.get('#stylist-form button[type="submit"]').click();
  await ui.waitFor(() => ui.text('#stylist-status').startsWith('DEMO'), 'Local Stylist without sharing consent');
  const picks = [...document.querySelectorAll('#recommendations [data-fit]')].map(button => button.dataset.fit);
  ui.check(picks.length && picks.every(id => prices.has(id)), 'Stylist returned unknown products');
  ui.check(picks.reduce((sum, id) => sum + prices.get(id), 0) <= budget, 'Stylist exceeded the budget');
  ui.check(ui.text('#outfit-total') === currency.format(picks.reduce((sum, id) => sum + prices.get(id), 0)), 'Outfit subtotal');
  ui.check(ui.text('#stylist-chat').includes('Đi làm, thích tối giản'), 'Stylist conversation history');
  ui.get('#add-look').click();
  ui.check(picks.every(id => document.querySelector('#fitting-list [data-remove="' + id + '"]')), 'Outfit did not reach fitting list');
  ui.get('#add-look-cart').click();
  ui.check(Number(ui.text('#cart-count')) === picks.length, 'Outfit did not reach the cart');
  const stored = JSON.parse(localStorage.getItem('atelier-v1'));
  ui.check(Object.keys(stored).sort().join(',') === 'cart,favorites,fitting', 'Unexpected fields in local storage');
  window.expectedCartCount = ui.text('#cart-count');
  ui.get('#stylist-reset').click();
  ui.check(!ui.text('#stylist-chat').includes('Đi làm, thích tối giản'), 'Conversation reset');
}

async function fittingAndPersistence(expectedCartCount) {
  const {smoke: ui} = window;
  ui.check(ui.text('#cart-count') === expectedCartCount, 'Cart reload persistence');
  ui.check(!document.querySelector('[data-cart-variant="r01:2"]'), 'Purchased variant stayed in cart');
  ui.get('button[data-collection="favorites"]').click();
  ui.get('#products [data-favorite="r01"][aria-pressed="true"]');
  ui.get('button[data-collection="all"]').click();
  ui.get('#fitting-list [data-remove="r01"]');
  ui.get('[data-filter="clothing"]').click();
  ui.get('#products [data-fit="c01"]').click();
  ui.get('#photo-product').value = 'c01';
  const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/i2cAAAAASUVORK5CYII='), byte => byte.charCodeAt(0));
  const transfer = new DataTransfer();
  transfer.items.add(new File([bytes], 'fixture.png', {type: 'image/png'}));
  ui.get('#person').files = transfer.files;
  ui.get('#garment').files = transfer.files;
  ui.get('#photo-form input[type="checkbox"]').checked = true;
  ui.get('#photo-form button').click();
  await ui.waitFor(() => ui.text('#photo-status').includes('Chưa kết nối dịch vụ'), 'VTON unavailable');
  ui.check(ui.get('#photo-result').hidden, 'Unavailable VTON showed an image');

  ui.get('[data-mode="live"]').click();
  ui.check(!ui.get('#camera').srcObject, 'Camera stream started without opt-in');
  const {galleryPhotos, saveGalleryPhoto} = await import('/js/gallery.mjs');
  ui.check((await galleryPhotos()).length === 0, 'Unexpected saved images');
  await saveGalleryPhoto({
    id: 'local-fixture', created: Date.now(), productIds: ['r01'],
    image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/i2cAAAAASUVORK5CYII=',
  });
  ui.get('[data-mode="live"]').click();
  const remove = await ui.waitFor(() => document.querySelector('#snapshots figure button'), 'Local gallery fixture');
  remove.click();
  await ui.waitFor(() => !document.querySelector('#snapshots figure'), 'Delete local gallery photo');
  ui.get('#mirror-toggle').click();
  await ui.waitFor(() => ui.get('#mirror-toggle').getAttribute('aria-pressed') === 'true', 'Open Smart Mirror');
  ui.get('#mirror-toggle').click();
  await ui.waitFor(() => ui.get('#mirror-toggle').getAttribute('aria-pressed') === 'false', 'Close Smart Mirror');
  const selected = ui.text('#active-product');
  ui.get('#next').click();
  ui.check(ui.text('#active-product') !== selected, 'Manual product switching');
  ui.get('#capture').click();
  ui.check(ui.get('#snapshot').hidden, 'Capture showed a result without a camera');
  ui.get('#camera-start').click();
  await ui.waitFor(() => ui.text('#camera-status').includes('từ chối quyền camera'), 'Denied browser camera permission');
  ui.check(!ui.get('#camera').srcObject, 'Denied permission left a video stream');
  ui.get('[data-mode="photo"]').click();
  ui.check(ui.get('#live').hidden && !ui.get('#camera').srcObject, 'Leaving camera tab');
}

async function renderTryOnFixture() {
  const {createARRenderer} = await import('/js/ar-renderer.mjs');
  const {products} = await import('/js/catalog.mjs');
  const ui = window.smoke;
  const canvas = document.createElement('canvas');
  const view = document.createElement('canvas');
  view.width = 450;
  view.height = 360;
  const context = view.getContext('2d', {willReadFrequently: true});
  const stage = await createARRenderer(canvas, name => { throw new Error('Could not load GLB ' + name); });
  const hand = [];
  hand[0] = {x: .27, y: .75};
  hand[5] = {x: .18, y: .52};
  hand[9] = {x: .24, y: .51};
  hand[13] = {x: .30, y: .51};
  hand[14] = {x: .30, y: .42};
  hand[17] = {x: .37, y: .54};
  const face = [];
  face[1] = {x: .60, y: .23};
  face[152] = {x: .60, y: .40};
  face[234] = {x: .51, y: .30};
  face[454] = {x: .69, y: .30};
  const pose = [];
  pose[11] = {x: .44, y: .54};
  pose[12] = {x: .78, y: .54};
  pose[13] = {x: .36, y: .68};
  pose[14] = {x: .86, y: .67};
  pose[15] = {x: .27, y: .68};
  pose[16] = {x: .93, y: .69};
  for(const [i,x,y] of [[23,.48,.69],[24,.73,.69],[25,.46,.82],[26,.75,.82],[27,.43,.95],[28,.77,.95]]) pose[i]={x,y};
  const items = products.filter(product => product.model);
  const shaderErrors = [];
  const previousError = console.error;
  console.error = (...args) => {
    if (args.map(String).join(' ').includes('Shader Error')) shaderErrors.push(args.map(String).join(' '));
    previousError(...args);
  };
  try {
    await ui.waitFor(
      () => stage.render(items, {hand, face, pose}, view.width, view.height, performance.now()).length === items.length,
      'GLB render with fixture landmarks'
    );
    context.drawImage(canvas, 0, 0);
    ui.check(context.getImageData(0, 0, view.width, view.height).data.some((value, i) => i % 4 === 3 && value > 5),
      'WebGL frame contained no visible jewelry');
    ui.check(stage.render(items, {}, view.width, view.height, performance.now()).length === 0, 'Overlay stays visible when tracking is lost');
    ui.check(shaderErrors.length === 0, shaderErrors.join(' | '));
  } finally {
    console.error = previousError;
    stage.dispose();
  }
}

async function cameraFallbackFixture() {
  const ui = window.smoke;
  const frame = document.createElement('canvas');
  frame.width = 160;
  frame.height = 90;
  const context = frame.getContext('2d');
  const paint = setInterval(() => {
    context.fillStyle = '#aa7651';
    context.fillRect(0, 0, frame.width, frame.height);
  }, 30);
  const stream = frame.captureStream(20);
  const originalMedia = navigator.mediaDevices.getUserMedia;
  const originalCanvas = HTMLCanvasElement.prototype.getContext;
  navigator.mediaDevices.getUserMedia = async options => {
    ui.check(options.audio === false, 'The camera requested audio');
    return stream;
  };
  HTMLCanvasElement.prototype.getContext = function (name, ...options) {
    return name.startsWith('webgl') ? null : originalCanvas.call(this, name, ...options);
  };
  try {
    ui.get('[data-mode="live"]').click();
    ui.get('#camera-start').click();
    await ui.waitFor(() => ui.get('#camera').readyState >= 2 && ui.text('#camera-status').includes('Camera đang bật'), 'Synthetic camera start');
    ui.get('#gesture-start').click();
    await ui.waitFor(() => ui.text('#camera-status').includes('Không tải được model tracking'), 'Model download failure');
    await ui.waitFor(() => ui.text('#camera-status').includes('cần WebGL'), 'Unavailable WebGL');
    ui.get('#capture').click();
    await ui.waitFor(() => !ui.get('#snapshot').hidden, 'Camera-only snapshot fallback');
    ui.check(ui.get('#snapshot').src.startsWith('data:image/jpeg;'), 'Missing local capture');
    ui.get('#snapshot-save').click();
    const remove = await ui.waitFor(() => document.querySelector('#snapshots figure button'), 'Save captured fixture locally');
    remove.click();
    await ui.waitFor(() => !document.querySelector('#snapshots figure'), 'Delete captured fixture');
    ui.get('[data-mode="photo"]').click();
    ui.check(stream.getTracks().every(track => track.readyState === 'ended'), 'Camera track survived mode change');
    ui.check(!ui.get('#camera').srcObject, 'Camera media source was not cleared');
  } finally {
    navigator.mediaDevices.getUserMedia = originalMedia;
    HTMLCanvasElement.prototype.getContext = originalCanvas;
    clearInterval(paint);
    stream.getTracks().forEach(track => track.stop());
  }
}

const executable = await findBrowser();
const tempRoot = resolve(tmpdir());
const profile = await mkdtemp(join(tempRoot, 'atelier-browser-'));
let browser;
let cdp;
try {
  delete process.env.GEMINI_API_KEY;
  delete process.env.VTON_URL;
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = execFile(executable, [
    '--headless', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--no-first-run', '--disable-background-networking',
    'about:blank',
  ], {windowsHide: true}, () => {});
  cdp = await connect(await discoverPage(profile, browser));

  async function evaluate(expression) {
    const result = await cdp.send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  }
  async function loadPage(navigation, params) {
    const [, result] = await Promise.all([
      cdp.waitFor('Page.loadEventFired'),
      cdp.send(navigation, params),
    ]);
    assert.ok(!result.errorText, result.errorText);
    await evaluate('(' + checkPage + ')()');
    await evaluate('smoke.waitFor(() => document.querySelector("#products article"), "Catalog initialization").then(() => true)');
  }

  async function screenshot(name) {
    if (!process.env.ATELIER_QA_SCREENSHOTS) return;
    const {data} = await cdp.send('Page.captureScreenshot', {format: 'png'});
    await writeFile(join(process.env.ATELIER_QA_SCREENSHOTS, name + '.png'), Buffer.from(data, 'base64'));
  }

  await cdp.send('Page.enable');
  const browserVersion = await cdp.send('Browser.getVersion');
  console.log('Browser: ' + browserVersion.product);
  await cdp.send('Browser.setPermission', {permission: {name: 'camera'}, setting: 'denied', origin});
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 900, deviceScaleFactor: 1, mobile: false});
  await loadPage('Page.navigate', {url: origin});
  await screenshot('desktop');
  await evaluate('(' + shopAndStyle + ')()');
  const cartCount = await evaluate('window.expectedCartCount');
  console.log('Passed: desktop catalog, cart, checkout, Stylist and outfit actions.');

  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
  await loadPage('Page.reload');
  await evaluate('scrollTo(0,0)');
  await screenshot('mobile');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Mobile horizontal overflow');
  await evaluate('(' + fittingAndPersistence + ')(' + JSON.stringify(cartCount) + ')');
  console.log('Passed: mobile-width layout, reload persistence, local gallery, VTON unavailable and camera permission denied.');
  if (process.env.ATELIER_CHECK_3D === '1') {
    await evaluate('(' + renderTryOnFixture + ')()');
    console.log('Passed: Three.js rendered jewelry and the rigged shirt with fixture landmarks.');
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', {urls: ['https://cdn.jsdelivr.net/npm/@mediapipe/*']});
    await evaluate('(' + cameraFallbackFixture + ')()');
    console.log('Passed: fixture stream exercised failed model download, missing WebGL, capture, save and camera stop.');
  }
} finally {
  cdp?.socket.close();
  if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
    const exited = once(browser, 'exit');
    browser.kill();
    await exited;
  }
  if (server.listening) {
    server.close();
    await once(server, 'close');
  }
  assert.equal(dirname(resolve(profile)), tempRoot);
  await rm(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
}
