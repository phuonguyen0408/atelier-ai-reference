import {getProduct, products} from './catalog.mjs';
import {saveGalleryPhoto} from './gallery.mjs';
import {productArtwork} from './product-art.mjs';

async function catalogGarment(productId) {
  const product = getProduct(productId);
  if (!product?.vtonCategory) throw Error('Chọn sản phẩm quần áo trước.');
  const artwork = productArtwork(product);
  if (!artwork) throw Error('Sản phẩm chưa có ảnh quần áo. Hãy chọn ảnh quần áo thay thế.');
  const sheet = new Image();
  sheet.src = artwork.source;
  await sheet.decode();
  const tile = document.createElement('canvas');
  tile.width = artwork.tile ? Math.floor(sheet.naturalWidth / 4) : sheet.naturalWidth;
  tile.height = artwork.tile ? Math.floor(sheet.naturalHeight / 2) : sheet.naturalHeight;
  const x = (artwork.tile?.column ?? 0) * tile.width;
  const y = (artwork.tile?.row ?? 0) * tile.height;
  tile.getContext('2d').drawImage(sheet,x,y,tile.width,tile.height,0,0,tile.width,tile.height);
  return tile.toDataURL('image/jpeg',.95);
}

const validImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

function validFile(file) {
  return file && validImageTypes.includes(file.type) && file.size > 0 && file.size <= 5_000_000;
}

function dataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!validFile(file)) {
      reject(new Error('Chọn ảnh PNG/JPEG/WebP tối đa 5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}

export function setupPhotoFitting(request) {
  const byId = id => document.getElementById(id);
  const form = byId('photo-form');
  const button = form.querySelector('button[type="submit"]');
  const status = byId('photo-status');
  const person = byId('person');
  const result = byId('photo-result');
  const download = byId('photo-download');
  const clear = byId('photo-clear');
  const save = byId('photo-save');
  const categories={top:'tops',bottom:'bottoms',dress:'one-pieces'};
  const slots = Object.fromEntries(Object.keys(categories).map(slot => [slot, {
    select:byId('photo-'+slot), file:byId(slot+'-garment'), image:byId(slot+'-preview-image'),
    figure:byId(slot+'-preview'), caption:byId(slot+'-preview-caption'), version:0, url:null,
  }]));
  let record, pending, source, catalogSignature;

  function clearResult() {
    record=undefined; save.hidden=true; save.disabled=false;
    result.removeAttribute('src');
    result.hidden=byId('result-figure').hidden=download.hidden=true;
    download.removeAttribute('href');
  }
  function resetAttempt() {
    pending?.abort(); pending=undefined; button.disabled=false;
    clearResult(); status.textContent='';
  }
  function updateBefore() {
    if(source) URL.revokeObjectURL(source);
    source=validFile(person.files[0]) ? URL.createObjectURL(person.files[0]) : undefined;
    const before=byId('photo-before');
    if(source) before.src=source; else before.removeAttribute('src');
    byId('before-figure').hidden=!source;
    clear.hidden=!(person.files.length || Object.values(slots).some(item=>item.select.value || item.file.files.length));
  }
  async function preview(slot) {
    const item=slots[slot]; const version=++item.version;
    if(item.url) URL.revokeObjectURL(item.url);
    item.url=null; item.figure.hidden=true; item.image.removeAttribute('src');
    const product=getProduct(item.select.value);
    item.file.disabled=!product;
    if(!product) return;
    try {
      let src;
      if(item.file.files.length) {
        if(!validFile(item.file.files[0])) throw Error('Chọn ảnh PNG/JPEG/WebP tối đa 5 MB.');
        src=item.url=URL.createObjectURL(item.file.files[0]);
      } else src=await catalogGarment(product.id);
      if(version!==item.version) return;
      item.image.src=src; item.figure.hidden=false;
      item.caption.textContent=product.name+(item.file.files.length ? ' · ảnh riêng' : ' · ảnh catalog');
    } catch(error) { if(version===item.version) status.textContent=error.message; }
  }
  function syncCatalog() {
    const signature=JSON.stringify(products.filter(p=>Object.values(categories).includes(p.vtonCategory)).map(p=>[p.id,p.name,p.vtonCategory,p.image,p.imageIndex]));
    if(signature===catalogSignature) return;
    catalogSignature=signature;
    for(const [slot,item] of Object.entries(slots)) {
      const previous=item.select.value;
      item.select.replaceChildren(new Option('Không chọn',''));
      for(const p of products.filter(p=>p.category==='clothing' && p.vtonCategory===categories[slot])) {
        item.select.add(new Option(p.name,p.id));
      }
      item.select.value=[...item.select.options].some(option=>option.value===previous) ? previous : '';
      if(previous!==item.select.value) { item.file.value=''; resetAttempt(); }
      preview(slot);
    }
  }
  function selectProduct(id) {
    const product=getProduct(id);
    const slot=Object.keys(categories).find(slot=>categories[slot]===product?.vtonCategory);
    if(!slot || slots[slot].select.value===id) return;
    slots[slot].select.value=id;
    slots[slot].select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  form.addEventListener('change',event=>{
    resetAttempt();
    const changed=Object.entries(slots).find(([,item])=>event.target===item.select);
    if(changed && changed[1].select.value) {
      for(const other of changed[0]==='dress'?['top','bottom']:['dress']) {
        slots[other].select.value='';slots[other].file.value='';preview(other);
      }
    }
    for(const [slot,item] of Object.entries(slots)) {
      if(event.target===item.select) item.file.value='';
      if(event.target===item.select || event.target===item.file) preview(slot);
    }
    updateBefore();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(pending) return;
    const selected=Object.entries(slots).filter(([,item])=>item.select.value);
    if(!selected.length) { status.textContent='Chọn ít nhất một áo, quần hoặc đầm/váy liền.'; return; }
    if(!form.elements.consent.checked) { status.textContent='Cần đồng ý gửi ảnh để xử lý.'; return; }
    const job=new AbortController(); pending=job;
    clearResult(); updateBefore(); button.disabled=true;
    status.textContent=selected.length===2?'Đang thử áo và quần… Quá trình gồm hai lượt xử lý.':'Đang thử trang phục…';
    const selection=selected.map(([slot,item])=>({slot,id:item.select.value,file:item.file.files[0]}));
    try {
      const payload={person:await dataUrl(person.files[0]),consent:true};
      for(const {slot,id,file} of selection) payload[slot]={productId:id,garment:file?await dataUrl(file):await catalogGarment(id)};
      if(job.signal.aborted) return;
      const generated=await request('/api/vton',payload,job.signal);
      if(job.signal.aborted) return;
      record={id:crypto.randomUUID(),created:Date.now(),image:generated.image,productIds:selection.map(item=>item.id)};
      save.hidden=false; result.src=download.href=generated.image;
      const extension=generated.image.match(/^data:image\/(jpeg|png|webp);/)?.[1];
      download.download='atelier-outfit.'+(extension==='jpeg'?'jpg':extension||'png');
      result.hidden=byId('result-figure').hidden=download.hidden=false;
      status.textContent='Đã có ảnh thử. Bạn có thể so sánh, tải xuống hoặc lưu vào thư viện.'+
        (Number.isFinite(generated.inference?.seconds)?' Thời gian: '+Math.round(generated.inference.seconds)+' giây.':'')+
        (Array.isArray(generated.inference?.warnings)?' '+generated.inference.warnings.filter(item=>typeof item==='string').join(' '):'');
    } catch(error) { if(!job.signal.aborted) status.textContent=error.message; }
    finally { if(pending===job) { pending=undefined; button.disabled=false; } }
  });
  save.onclick=async()=>{
    if(!record || save.disabled) return;
    const active=record; save.disabled=true;
    try {
      const saved=await saveGalleryPhoto(active);
      if(record!==active) return;
      status.textContent=saved?'Đã lưu ảnh thử vào thư viện trên thiết bị.':'Thư viện đã đầy. Hãy xóa một ảnh rồi thử lại.';
      save.disabled=saved;
    } catch { if(record===active) {save.disabled=false;status.textContent='Trình duyệt chưa lưu được ảnh.';} }
  };
  clear.onclick=()=>{
    resetAttempt(); form.reset();
    for(const slot of Object.keys(slots)) preview(slot);
    updateBefore();
  };
  window.addEventListener('pagehide',()=>{
    pending?.abort(); if(source) URL.revokeObjectURL(source);
    for(const item of Object.values(slots)) {item.version++;if(item.url) URL.revokeObjectURL(item.url);}
  });
  syncCatalog();
  return {syncCatalog,selectProduct};
}
