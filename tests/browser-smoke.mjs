import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {access, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {server} from '../server/index.mjs';
import {jewelryPhotoUIFixture,jewelryPhotoActualFixture,jewelryPhotoFailureFixture} from './jewelry-photo-browser.mjs';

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

async function collectionImageAudit() {
  const {smoke:ui} = window;
  const catalog = await fetch('/api/products').then(response => response.json());
  const rows = [];
  ui.get('button[data-collection="all"]').click();
  for (let page = 1; page <= Math.ceil(catalog.length / 6); page++) {
    ui.get('#catalog-pagination [data-page="' + page + '"]').click();
    for (const card of document.querySelectorAll('#products article')) {
      const id = card.querySelector('[data-detail]').dataset.detail;
      const product = catalog.find(item => item.id === id);
      const art = card.querySelector('.product-art');
      const bounds = art.getBoundingClientRect();
      const missing = art.classList.contains('product-art-missing');
      const style = getComputedStyle(art);
      const url = art.currentSrc || art.getAttribute('src') || style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
      let status = null, dimensions = null, rendered = false;
      if (!missing) {
        ui.check(url, 'Missing rendered URL: ' + id);
        const response = await fetch(url);
        status = response.status;
        ui.check(response.ok && response.headers.get('content-type')?.startsWith('image/'), 'Invalid image response: ' + id);
        const image = art instanceof HTMLImageElement ? art : new Image();
        if (image !== art) image.src = url;
        image.loading = 'eager';
        try { await image.decode(); }
        catch (error) { throw new Error('Image decode failed: ' + id + ' ' + url + ': ' + error.message); }
        dimensions = [image.naturalWidth, image.naturalHeight];
        rendered = dimensions.every(value => value > 0) && bounds.width > 0 && bounds.height > 0 && style.visibility === 'visible';
        ui.check(rendered, 'Image did not render: ' + id);
        if (!(art instanceof HTMLImageElement)) ui.check(style.backgroundSize === '400% 200%', 'Contact sheet scaling: ' + id);
      }
      rows.push({id, name:product.name, image:product.image, imageIndex:product.imageIndex,
        page, url:url ? new URL(url, location.href).pathname : null, status, dimensions, rendered, missing,
        backgroundPosition:missing ? null : style.backgroundPosition});
    }
  }
  ui.check(rows.length === catalog.length && new Set(rows.map(row => row.id)).size === catalog.length, 'Incomplete image audit');
  ui.get('button[data-collection="all"]').click();
  // Let pagination's queued frame and smooth scroll finish before other fixtures.
  await new Promise(resolve => setTimeout(resolve, 900));
  return rows;
}

async function clothingArtwork() {
  const {smoke:ui} = window;
  const {productArtwork} = await import('/js/product-art.mjs');
  const products = await fetch('/api/products').then(response => response.json());
  for (const product of products.filter(item => item.category === 'clothing')) {
    const art = productArtwork(product);
    ui.check(art, 'Missing clothing artwork: ' + product.id);
    const image = new Image();
    image.src = art.source;
    await image.decode();
    const width = art.tile ? Math.floor(image.naturalWidth / 4) : image.naturalWidth;
    const height = art.tile ? Math.floor(image.naturalHeight / 2) : image.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, (art.tile?.column ?? 0)*width, (art.tile?.row ?? 0)*height, width, height, 0, 0, 32, 32);
    const data = ctx.getImageData(0,0,32,32).data;
    const colors = new Set();
    for (let i=0;i<data.length;i+=4) if(data[i+3]) colors.add(data[i]+','+data[i+1]+','+data[i+2]);
    ui.check(colors.size > 32, 'Blank or invalid garment crop: ' + product.id);
  }
  ui.get('[data-filter="clothing"]').click();
  ui.check(document.querySelectorAll('#products article').length === 6, 'Clothing first page');
  ui.check(!document.querySelector('#products .product-art-missing'), 'Missing clothing photo');
  for (const image of document.querySelectorAll('#products img.product-photo')) {
    image.loading = 'eager';
    await image.decode();
  }
  ui.get('[data-page="2"]').click();
  ui.check(document.querySelectorAll('#products article').length === 1, 'Clothing second page');
  await ui.get('#products img.product-photo').decode();
  ui.get('[data-page="1"]').click();
  ui.get('#products').scrollIntoView();
}

async function photoLayoutFixture() {
  const {smoke:ui}=window;
  ui.get('[data-mode="photo"]').click();
  for(const [slot,id] of [['top','c04'],['bottom','c03']]) {
    const select=ui.get('#photo-'+slot);select.value=id;
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await ui.waitFor(()=>!ui.get('#'+slot+'-preview').hidden,'Photo preview layout '+slot);
    await ui.get('#'+slot+'-preview-image').decode();
  }
  ui.get('#photo').scrollIntoView();
}

async function dressLayoutFixture() {
  const {smoke:ui}=window;
  const select=ui.get('#photo-dress');select.value='c02';
  select.dispatchEvent(new Event('change',{bubbles:true}));
  await ui.waitFor(()=>!ui.get('#dress-preview').hidden,'Dress layout preview');
  await ui.get('#dress-preview-image').decode();
  ui.check(!ui.get('#photo-top').required && !ui.get('#photo-bottom').required,'Separate selectors must remain optional');
  ui.check(document.documentElement.scrollWidth<=innerWidth,'Dress layout overflow');
  select.scrollIntoView({block:'start'});
}

async function auditSilkAndTailor(personUri,selection=[['top','c06'],['bottom','c03']]) {
  const {smoke:ui}=window;
  ui.get('[data-mode="photo"]').click();
  for(const [slot,id] of selection) {
    const select=ui.get('#photo-'+slot);select.value=id;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const bytes=Uint8Array.from(atob(personUri.split(',')[1]),v=>v.charCodeAt(0));
  const files=new DataTransfer();files.items.add(new File([bytes],'synthetic-person.jpg',{type:'image/jpeg'}));
  ui.get('#person').files=files.files;
  ui.get('#photo-form input[name="consent"]').checked=true;
  const original=window.fetch;let posted;
  window.fetch=(url,options)=>{
    if(url==='/api/vton')posted=JSON.parse(options.body);
    return original(url,options);
  };
  try {
    ui.get('#photo-form button').click();
    await ui.waitFor(()=>ui.text('#photo-status').includes('AUDIT_CAPTURED'),'Node -> upstream request audit');
    ui.check(selection.every(([slot,id])=>posted[slot]?.productId===id),'Wrong audited IDs');
    const {productArtwork}=await import('/js/product-art.mjs');
    const catalog=await original('/api/products').then(response=>response.json());
    const expected={};
    for(const [slot,id] of selection) {
      const art=productArtwork(catalog.find(p=>p.id===id));
      const image=new Image();image.src=art.source;await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=art.tile?Math.floor(image.naturalWidth/4):image.naturalWidth;
      canvas.height=art.tile?Math.floor(image.naturalHeight/2):image.naturalHeight;
      const x=(art.tile?.column??0)*canvas.width,y=(art.tile?.row??0)*canvas.height;
      canvas.getContext('2d').drawImage(image,x,y,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL('image/jpeg',.95);
      ui.check(posted[slot].garment===encoded,'Wrong actual POST image '+id);
      expected[slot]={productId:id,source:art.source,sourceSize:[image.naturalWidth,image.naturalHeight],
        crop:[x,y,canvas.width,canvas.height],encodedSize:[canvas.width,canvas.height]};
    }
    return {posted,expected};
  } finally {window.fetch=original;ui.get('#photo-clear').click();}
}

async function shopAndStyle() {
  const {smoke: ui} = window;
  const catalog = await fetch('/api/products').then(response => response.json());
  const prices = new Map(catalog.map(({id, price}) => [id, price]));
  ui.check(ui.text('#catalog-results').startsWith(String(catalog.length)), 'Catalog did not count all products');
  ui.check(document.querySelectorAll('#products article').length === 6, 'Catalog first page');
  ui.check(ui.get('.hero img').naturalWidth > 0, 'Editorial asset unavailable');
  ui.check(document.querySelectorAll('#catalog-pagination [data-page]').length >= 5, 'Catalog page numbers missing');
  const catalogIds = new Set();
  for (let page = 1; page <= Math.ceil(catalog.length / 6); page++) {
    ui.get('#catalog-pagination [data-page="' + page + '"]').click();
    for (const card of document.querySelectorAll('#products article')) catalogIds.add(card.querySelector('[data-detail]').dataset.detail);
  }
  ui.check(catalogIds.size === catalog.length, 'Catalog pagination omitted or duplicated products');
  ui.check(document.querySelector('#products .product-art-missing') || catalog.some(product => !product.image && product.imageIndex === null), 'Missing-artwork products not represented');
  ui.get('[data-page="2"]').click();
  ui.check(document.querySelectorAll('#products article').length === 6, 'Catalog second page');  // second page also shows 6 items (or fewer if last page)
  ui.check(ui.get('#catalog-pagination [aria-current="page"]').textContent === '2', 'Active catalog page not marked');
  await ui.waitFor(() => {
    const section = ui.get('#shop').getBoundingClientRect();
    const header = ui.get('.site-header').getBoundingClientRect();
    return section.top >= header.bottom - 2 && section.top < header.bottom + 40;
  }, 'Pagination scroll to Collection below sticky header');
  ui.check(ui.get('#products [data-detail]').dataset.detail === catalog[6].id, 'Second page content was not rendered');
  ui.get('[data-page="1"]').click();
  ui.get('[data-filter="clothing"]').click();
  ui.get('[data-page="2"]').click();
  ui.check(ui.text('#catalog-results').startsWith('7') && ui.get('#filters [aria-pressed="true"]').dataset.filter === 'clothing',
    'Active category filter was lost during pagination');
  ui.check(ui.get('#products [data-detail]').dataset.detail === 'c07', 'Filtered catalog page content');
  ui.get('[data-page="1"]').click();
  ui.get('[data-filter="all"]').click();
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
  const choose=(slot,value)=>{const input=ui.get('#photo-'+slot);input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));};
  const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/i2cAAAAASUVORK5CYII='),byte=>byte.charCodeAt(0));
  const transfer=new DataTransfer();transfer.items.add(new File([bytes],'fixture.png',{type:'image/png'}));
  ui.get('#person').files=transfer.files;
  ui.get('#photo-form input[type="checkbox"]').checked=true;
  ui.get('[data-mode="photo"]').click();
  choose('top','c01');choose('bottom','');
  ui.get('#photo-form button').click();
  await ui.waitFor(()=>ui.text('#photo-status').includes('Chưa kết nối dịch vụ'),'VTON unavailable');
  ui.check(ui.get('#photo-result').hidden,'Unavailable VTON showed an image');

  const originalFetch=window.fetch;
  const catalog=await originalFetch('/api/products').then(response=>response.json());
  for(const [slot,category] of [['top','tops'],['bottom','bottoms'],['dress','one-pieces']]) {
    const options=[...ui.get('#photo-'+slot).options];
    ui.check(options[0].value==='' && options[0].text==='Không chọn','Optional selection '+slot);
    ui.check(options.slice(1).every(option=>catalog.find(p=>p.id===option.value)?.vtonCategory===category),'Wrong category '+slot);
  }
  const {productArtwork}=await import('/js/product-art.mjs');
  let submitted,success=false,calls=0;
  window.fetch=async(url,options)=>{
    if(url!=='/api/vton')return originalFetch(url,options);
    submitted=JSON.parse(options.body);calls++;
    return new Response(JSON.stringify(success?{image:'data:image/png;base64,'+btoa(String.fromCharCode(...bytes)),inference:{seconds:12,warnings:['Ảnh có vùng cơ thể khó nhận diện; kết quả có thể kém chính xác.']}}: {error:'Ảnh mặc định đã kiểm tra'}),{status:success?200:503});
  };
  try {
    for(const [top,bottom] of [['c01',''],['','c03'],['c04','c03']]) {
      choose('top',top);choose('bottom',bottom);submitted=undefined;
      ui.get('#photo-form button').click();
      await ui.waitFor(()=>submitted && !ui.get('#photo-form button').disabled,'Optional selection submission');
      ui.check(submitted.person && submitted.consent,'Missing shared person or consent');
      for(const [slot,id] of [['top',top],['bottom',bottom]]) {
        ui.check(Boolean(submitted[slot])===Boolean(id),'Unexpected slot '+slot);
        if(!id)continue;
        ui.check(submitted[slot].productId===id,'Wrong selected product');
        const art=productArtwork(catalog.find(product=>product.id===id));
        const source=new Image();source.src=art.source;await source.decode();
        const expected=document.createElement('canvas');
        expected.width=art.tile?Math.floor(source.naturalWidth/4):source.naturalWidth;
        expected.height=art.tile?Math.floor(source.naturalHeight/2):source.naturalHeight;
        expected.getContext('2d').drawImage(source,(art.tile?.column??0)*expected.width,(art.tile?.row??0)*expected.height,
          expected.width,expected.height,0,0,expected.width,expected.height);
        ui.check(submitted[slot].garment===expected.toDataURL('image/jpeg',.95),'Wrong default garment '+id);
        await ui.waitFor(()=>!ui.get('#'+slot+'-preview').hidden,'Selected preview '+slot);
      }
    }
    ui.check([...ui.get('#photo-dress').options].some(option=>option.value==='c02'),'Noir Evening missing');
    choose('dress','c02');
    ui.check(!ui.get('#photo-top').value && !ui.get('#photo-bottom').value,'Dress did not clear separates');
    submitted=undefined;ui.get('#photo-form button').click();
    await ui.waitFor(()=>submitted && !ui.get('#photo-form button').disabled,'Dress-only request');
    ui.check(submitted.dress?.productId==='c02' && !submitted.top && !submitted.bottom,'Dress request mixed with separates');
    await ui.waitFor(()=>!ui.get('#dress-preview').hidden,'Dress preview');
    choose('top','c06');ui.check(!ui.get('#photo-dress').value,'Top did not clear dress');
    choose('bottom','c03');ui.check(ui.get('#photo-top').value==='c06','Adding pants cleared top');
    choose('dress','c02');choose('bottom','c03');
    ui.check(!ui.get('#photo-dress').value && !ui.get('#photo-top').value,'Bottom did not clear dress');
    choose('top','');choose('bottom','');const previousCalls=calls;
    ui.get('#photo-form button').click();
    ui.check(ui.text('#photo-status').includes('ít nhất một'),'Empty selection was not blocked');
    ui.check(calls===previousCalls,'Empty selection called inference');
    choose('top','c01');choose('bottom','c03');choose('top','c04');
    ui.check(ui.get('#photo-bottom').value==='c03','Changing top reset bottom');
    choose('bottom','c05');ui.check(ui.get('#photo-top').value==='c04','Changing bottom reset top');
    // Each replacement upload is independent of the other slot.
    for(const slot of ['top','bottom']) {
      const slotFiles=new DataTransfer();
      slotFiles.items.add(new File([bytes],slot+'-fixture.png',{type:'image/png'}));
      ui.get('#'+slot+'-garment').files=slotFiles.files;
      ui.get('#'+slot+'-garment').dispatchEvent(new Event('change',{bubbles:true}));
    }
    success=true;submitted=undefined;ui.get('#photo-form button').click();
    await ui.waitFor(()=>!ui.get('#photo-result').hidden,'Final result UI fixture');
    ui.check(ui.text('#photo-status').includes('kết quả có thể kém chính xác.'),'Missing best-effort accuracy warning');
    for(const slot of ['top','bottom'])ui.check(submitted[slot].garment==='data:image/png;base64,'+btoa(String.fromCharCode(...bytes)),'Upload not used '+slot);
    ui.check(!ui.get('#photo-download').hidden && ui.get('#photo-download').download.endsWith('.png'),'Final download');
    const gallery=await import('/js/gallery.mjs');
    ui.get('#photo-save').click();await ui.waitFor(()=>ui.text('#photo-status').includes('Đã lưu'),'Save final outfit');
    const records=await gallery.galleryPhotos();
    ui.check(records.length===1 && records[0].productIds.join(',')==='c04,c05','Outfit gallery IDs');
    await gallery.deleteGalleryPhoto(records[0].id);
    choose('top','c06');ui.check(ui.get('#photo-result').hidden,'Changing selection left stale result');
    ui.check(ui.get('#photo-bottom').value==='c05','Top change lost selected bottom');
    ui.check(ui.get('#bottom-garment').files.length===1,'Top change lost bottom replacement upload');
    ui.get('#photo-clear').click();
    ui.check(ui.get('#photo-top').value==='' && ui.get('#photo-bottom').value==='' && !ui.get('#person').files.length,'Reset did not clear form');
  } finally {window.fetch=originalFetch;}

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
const orientationUri='data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/jewelry/orientation6.jpg',import.meta.url))).toString('base64');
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
  if (process.env.ATELIER_COLLECTION_AUDIT) {
    const output = resolve(process.env.ATELIER_COLLECTION_AUDIT);
    await mkdir(output, {recursive:true});
    const rows = await evaluate('(' + collectionImageAudit + ')()');
    await writeFile(join(output, 'desktop.json'), JSON.stringify(rows, null, 2));
    console.log('Collection image audit: ' + rows.filter(row => row.rendered).length + ' rendered, ' + rows.filter(row => row.missing).length + ' missing assets.');
  }
  await screenshot('desktop');
  if(process.env.ATELIER_OUTFIT_AUDIT_DIR) {
    let received;
    const upstream=createServer(async(request,response)=>{
      const chunks=[];for await(const chunk of request)chunks.push(chunk);
      received=JSON.parse(Buffer.concat(chunks));
      response.writeHead(422,{'Content-Type':'application/json'});
      response.end(JSON.stringify({detail:'AUDIT_CAPTURED'}));
    });
    upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
    process.env.VTON_URL='http://127.0.0.1:'+upstream.address().port;
    try {
      const personUri='data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/vton/person.jpg',import.meta.url))).toString('base64');
      const audit=await evaluate('('+auditSilkAndTailor+')('+JSON.stringify(personUri)+')');
      assert.equal(received.person,audit.posted.person);
      const directory=resolve(process.env.ATELIER_OUTFIT_AUDIT_DIR);await mkdir(directory,{recursive:true});
      for(const slot of ['top','bottom']) {
        assert.deepEqual(received[slot],{garment:audit.posted[slot].garment});
        const bytes=Buffer.from(received[slot].garment.split(',')[1],'base64');
        audit.expected[slot].payloadSha256=createHash('sha256').update(bytes).digest('hex');
        audit.expected[slot].payloadBytes=bytes.length;
        await writeFile(join(directory,slot+'-received.jpg'),bytes);
      }
      await writeFile(join(directory,'upstream-request.json'),JSON.stringify(received));
      await writeFile(join(directory,'audit.json'),JSON.stringify(audit.expected,null,2));
      console.log('Passed: actual browser -> Node -> upstream c06/c03 bytes match catalog source/crop.');
      const dressAudit=await evaluate('('+auditSilkAndTailor+')('+JSON.stringify(personUri)+',[["dress","c02"]])');
      assert.deepEqual(Object.keys(received).sort(),['dress','person']);
      assert.deepEqual(received.dress,{garment:dressAudit.posted.dress.garment});
      const dressBytes=Buffer.from(received.dress.garment.split(',')[1],'base64');
      dressAudit.expected.dress.payloadSha256=createHash('sha256').update(dressBytes).digest('hex');
      await writeFile(join(directory,'dress-received.jpg'),dressBytes);
      await writeFile(join(directory,'dress-upstream-request.json'),JSON.stringify(received));
      await writeFile(join(directory,'dress-audit.json'),JSON.stringify(dressAudit.expected,null,2));
      console.log('Passed: actual c02 one-pieces request contains dress only and correct catalog crop.');
    } finally {
      delete process.env.VTON_URL;
      await new Promise(resolve=>upstream.close(resolve));
    }
  }
  await evaluate('(' + clothingArtwork + ')()');
  await screenshot('clothing-desktop');
  await evaluate('(' + photoLayoutFixture + ')()');
  await screenshot('photo-desktop');
  await evaluate('(' + dressLayoutFixture + ')()');
  await screenshot('photo-dress-desktop');
  await evaluate('(' + jewelryPhotoUIFixture + ')('+JSON.stringify(orientationUri)+')');
  await evaluate('document.querySelector(\'[data-mode="jewelry-photo"]\').click()');
  await screenshot('jewelry-desktop');
  await evaluate('document.querySelector(\'[data-mode="photo"]\').click()');
  await evaluate('document.querySelector("#photo-clear").click()');
  await evaluate('document.querySelector(\'[data-filter="all"]\').click()');
  await evaluate('(' + shopAndStyle + ')()');
  const cartCount = await evaluate('window.expectedCartCount');
  console.log('Passed: desktop catalog, cart, checkout, Stylist and outfit actions.');

  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true});
  await loadPage('Page.reload');
  if (process.env.ATELIER_COLLECTION_AUDIT) {
    const rows = await evaluate('(' + collectionImageAudit + ')()');
    await writeFile(join(resolve(process.env.ATELIER_COLLECTION_AUDIT), 'mobile.json'), JSON.stringify(rows, null, 2));
  }
  await evaluate('scrollTo(0,0)');
  await evaluate(`(async()=>{
    const shop=document.querySelector('#shop'), header=document.querySelector('.site-header');
    document.querySelector('#catalog-pagination [data-page="2"]').click();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {items:document.querySelectorAll('#products article').length, shopTop:shop.getBoundingClientRect().top,
      headerBottom:header.getBoundingClientRect().bottom, current:document.querySelector('#catalog-pagination [aria-current="page"]')?.textContent};
  })()`);
  await evaluate(`new Promise(resolve=>setTimeout(resolve,700))`);
  const mobilePageState = await evaluate(`({items:document.querySelectorAll('#products article').length, shopTop:document.querySelector('#shop').getBoundingClientRect().top,
    headerBottom:document.querySelector('.site-header').getBoundingClientRect().bottom, headerPosition:getComputedStyle(document.querySelector('.site-header')).position,
    current:document.querySelector('#catalog-pagination [aria-current="page"]')?.textContent})`);
  assert.equal(mobilePageState.items, 6, 'Mobile catalog page content');
  assert.equal(mobilePageState.current, '2', 'Mobile page number state');
  const scrolledBelowHeader = mobilePageState.headerPosition === 'static' ? Math.abs(mobilePageState.shopTop) < 3 :
    mobilePageState.shopTop >= mobilePageState.headerBottom + 8 && mobilePageState.shopTop < mobilePageState.headerBottom + 40;
  assert.ok(scrolledBelowHeader,
    'Mobile pagination scroll position: ' + JSON.stringify(mobilePageState));
  await evaluate("document.querySelector('#catalog-pagination [data-page=\"1\"]').click();scrollTo(0,0)");
  await screenshot('mobile');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Mobile horizontal overflow');
  await evaluate('(' + clothingArtwork + ')()');
  await screenshot('clothing-mobile');
  await evaluate('document.querySelector(\'[data-filter="all"]\').click()');
  await evaluate('(' + fittingAndPersistence + ')(' + JSON.stringify(cartCount) + ')');
  await evaluate('(' + photoLayoutFixture + ')()');
  await screenshot('photo-mobile');
  await evaluate('(' + dressLayoutFixture + ')()');
  await screenshot('photo-dress-mobile');
  await evaluate('(' + jewelryPhotoUIFixture + ')('+JSON.stringify(orientationUri)+')');
  await evaluate('document.querySelector(\'[data-mode="jewelry-photo"]\').click()');
  await screenshot('jewelry-mobile');
  await evaluate('document.querySelector(\'[data-mode="photo"]\').click()');
  await evaluate('document.querySelector("#photo-clear").click()');
  console.log('Passed: mobile-width layout, reload persistence, local gallery, VTON unavailable and camera permission denied.');
  if(process.env.ATELIER_CHECK_JEWELRY==='1') {
    const uri='data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/jewelry/person.jpg',import.meta.url))).toString('base64');
    const armsDownUri='data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/vton/person.jpg',import.meta.url))).toString('base64');
    await evaluate('window.jewelryQA={done:false};('+jewelryPhotoActualFixture+')('+JSON.stringify(uri)+','+JSON.stringify(armsDownUri)+').then(value=>window.jewelryQA={done:true,value},error=>window.jewelryQA={done:true,error:String(error.stack)});true');
    const deadline=Date.now()+180000;
    while(!await evaluate('window.jewelryQA.done')) {assert.ok(Date.now()<deadline,'Actual jewelry inference timed out');await delay(250);}
    const result=await evaluate('window.jewelryQA');assert.ok(!result.error,result.error);
    const output=resolve('outputs/jewelry-photo/actual');await mkdir(output,{recursive:true});
    for(const [name,item] of Object.entries(result.value.cases)) {
      if(item.image) {await writeFile(join(output,name+'.png'),Buffer.from(item.image.split(',')[1],'base64'));delete item.image;}
    }
    await writeFile(join(output,'results.json'),JSON.stringify(result.value,null,2));
    console.log('Actual MediaPipe IMAGE jewelry results: '+JSON.stringify(result.value.cases));
  }
  if (process.env.ATELIER_CHECK_3D === '1') {
    await evaluate('(' + renderTryOnFixture + ')()');
    console.log('Passed: Three.js rendered jewelry and the rigged shirt with fixture landmarks.');
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', {urls: ['https://cdn.jsdelivr.net/npm/@mediapipe/*']});
    await evaluate('(' + cameraFallbackFixture + ')()');
    console.log('Passed: fixture stream exercised failed model download, missing WebGL, capture, save and camera stop.');
  }
  if(process.env.ATELIER_CHECK_JEWELRY==='1') {
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.setBlockedURLs',{urls:['https://storage.googleapis.com/mediapipe-models/*','https://cdn.jsdelivr.net/npm/@mediapipe/*']});
    const uri='data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/jewelry/person.jpg',import.meta.url))).toString('base64');
    await evaluate('('+jewelryPhotoFailureFixture+')('+JSON.stringify(uri)+')');
    console.log('Passed: Photo Jewelry reports failed IMAGE model download and missing WebGL.');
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
