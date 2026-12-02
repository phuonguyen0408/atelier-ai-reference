import {products, categories} from './catalog.mjs';
import {productArtwork} from './product-art.mjs';
import {saveGalleryPhoto} from './gallery.mjs';
import {jewelryCategories, jewelryBindings, supportedJewelry} from './jewelry-photo-geometry.mjs';
import {createImageTracker, createJewelryRenderer} from './jewelry-photo-runtime.mjs';

export async function decodeJewelryPhoto(file) {
  const started=performance.now();
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size>5_000_000)
    throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.');
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const signature=file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
    file.type==='image/png'?[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n):
      String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if(!signature)throw Error('Định dạng file không khớp loại ảnh.');
  let image;
  try {image=await createImageBitmap(file,{imageOrientation:'from-image'});}
  catch {throw Error('Không giải mã được ảnh. Hãy chọn file khác.');}
  if(Math.min(image.width,image.height)<64 || Math.max(image.width,image.height)>4096 || image.width*image.height>12_000_000) {
    image.close();throw Error('Ảnh cần cạnh 64–4096 px và tối đa 12 triệu pixel; hãy thu nhỏ ảnh trước khi chọn.');
  }
  return {image,decodeMs:performance.now()-started};
}

export function createPhotoJewelryProcessor({trackerFactory=createImageTracker, rendererFactory=createJewelryRenderer}={}) {
  let tracker,rendererPromise,closed=false,busy=false;
  const detections=new WeakMap();
  return {
    async process(image,product,options={},cacheKey=image) {
      if(closed)throw Error('Phiên xử lý ảnh đã đóng.');
      if(busy)throw Error('Đang xử lý ảnh trước.');
      if(!supportedJewelry(product))throw Error('Sản phẩm này chưa có GLB riêng được hiệu chỉnh cho ảnh.');
      busy=true;const start=performance.now();
      try {
        tracker??=trackerFactory();
        let cached=detections.get(cacheKey);if(!cached){cached=new Map();detections.set(cacheKey,cached);}
        const hit=cached.has(product.category);
        const frame=hit?cached.get(product.category):await tracker.detect(image,product.category);
        if(closed)throw Error('Phiên xử lý ảnh đã đóng.');
        if(!hit)cached.set(product.category,frame);
        const geometryStart=performance.now();
        const matches=jewelryBindings(product.category,frame,options,image.width/image.height);
        const geometryMs=performance.now()-geometryStart;
        const runtimeStart=performance.now();
        rendererPromise??=rendererFactory().catch(error=>{rendererPromise=undefined;throw error;});
        const renderer=await rendererPromise;
        if(closed) {renderer.close();throw Error('Phiên xử lý ảnh đã đóng.');}
        const runtimeLoadMs=performance.now()-runtimeStart;
        const result=await renderer.render(image,product,matches);
        if(closed)throw Error('Phiên xử lý ảnh đã đóng.');
        return {...result,matches,timings:{...(hit?{landmarkLoadMs:0,landmarkDetectionMs:0}:frame.timings),
          landmarkCacheHit:hit,geometryMs,runtimeLoadMs,...result.timings,totalMs:performance.now()-start}};
      } finally {busy=false;}
    },
    close() {closed=true;tracker?.close();rendererPromise?.then(renderer=>renderer.close(),()=>{});},
  };
}

export function setupJewelryPhoto() {
  const byId=id=>document.getElementById(id);
  const form=byId('jewelry-photo-form'),file=byId('jewelry-person'),category=byId('jewelry-category');
  const select=byId('jewelry-product'),status=byId('jewelry-status'),button=byId('jewelry-try');
  const source=byId('jewelry-source'),result=byId('jewelry-result'),download=byId('jewelry-download'),save=byId('jewelry-save');
  let decoded,processor,revision=0,busy=false,record,resultUrl,anchors={},previewRevision=0,saveBusy=false;
  const revoke=()=>{if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=undefined;};
  function clearResult() {
    revoke();record=undefined;result.removeAttribute('src');download.removeAttribute('href');
    byId('jewelry-after').hidden=download.hidden=save.hidden=byId('jewelry-timing-details').hidden=true;
  }
  function invalidate() {revision++;clearResult();status.textContent='';}
  function drawSource() {
    if(!decoded)return;
    source.width=decoded.image.width;source.height=decoded.image.height;
    const context=source.getContext('2d');context.drawImage(decoded.image,0,0);
    for(const [side,p] of Object.entries(anchors)) {
      context.beginPath();context.arc(p.x*source.width,p.y*source.height,Math.max(4,source.width*.005),0,Math.PI*2);
      context.fillStyle=side==='left'?'#1675ce':'#c04522';context.fill();
    }
  }
  async function preview() {
    const version=++previewRevision,product=products.find(p=>p.id===select.value);
    byId('jewelry-preview').hidden=true;
    if(!product)return;
    byId('jewelry-preview-name').textContent=product.name+(supportedJewelry(product)?' · GLB demo':' · Chưa có GLB riêng được hiệu chỉnh');
    byId('jewelry-preview').hidden=false;
    const canvas=byId('jewelry-product-art');canvas.hidden=true;
    const art=productArtwork(product);if(!art)return;
    try {
      const image=new Image();image.src=art.source;await image.decode();if(version!==previewRevision)return;
      const width=art.tile?Math.floor(image.naturalWidth/4):image.naturalWidth;
      const height=art.tile?Math.floor(image.naturalHeight/2):image.naturalHeight;
      canvas.width=width;canvas.height=height;
      canvas.getContext('2d').drawImage(image,(art.tile?.column??0)*width,(art.tile?.row??0)*height,width,height,0,0,width,height);
      canvas.hidden=false;
    } catch {if(version===previewRevision)byId('jewelry-preview-name').textContent+=' · Không tải được ảnh minh họa';}
  }
  function syncProducts() {
    const previous=select.value;
    select.replaceChildren(new Option('Chọn sản phẩm',''));
    for(const p of products.filter(p=>p.category===category.value)) {
      const option=new Option(p.name+(supportedJewelry(p)?'':' · Chưa hiệu chỉnh'),p.id);
      option.disabled=!supportedJewelry(p);select.add(option);
    }
    select.value=[...select.options].some(o=>o.value===previous&&!o.disabled)?previous:'';
    if(!select.value)select.value=[...select.options].find(o=>o.value&&!o.disabled)?.value??'';
    const hand=['ring','bracelet'].includes(category.value);
    byId('jewelry-hand-options').hidden=!hand;
    byId('jewelry-finger-field').hidden=category.value!=='ring';
    byId('jewelry-neck-options').hidden=category.value!=='necklace';
    byId('jewelry-ear-options').hidden=category.value!=='earrings';
    preview();
  }
  for(const kind of jewelryCategories)category.add(new Option(categories[kind],kind));
  syncProducts();
  file.addEventListener('change',async()=>{
    invalidate();anchors={};byId('jewelry-clear-neck').checked=false;
    decoded?.image.close();decoded=undefined;source.width=source.height=1;byId('jewelry-before').hidden=true;
    const version=revision;
    try {
      const loaded=await decodeJewelryPhoto(file.files[0]);
      if(version!==revision){loaded.image.close();return;}
      decoded=loaded;drawSource();byId('jewelry-before').hidden=false;
      status.textContent='Đã đọc ảnh. Chọn sản phẩm rồi thử; ảnh không gửi lên server.';
    } catch(error) {if(version===revision)status.textContent=error.message;}
  });
  form.addEventListener('change',event=>{
    if(event.target===file)return;
    invalidate();
    if(event.target===category){anchors={};drawSource();syncProducts();}
    if(event.target===select)preview();
  });
  function mark(x,y) {
    if(category.value!=='earrings'||!decoded||busy)return;
    invalidate();const side=byId('jewelry-mark-side').value;
    anchors[side]={x,y,z:0};drawSource();status.textContent='Đã đánh dấu tai bên '+(side==='left'?'trái':'phải')+' ảnh. Chỉ chọn điểm trên dái tai đang nhìn thấy.';
  }
  source.addEventListener('click',event=>{
    const box=source.getBoundingClientRect();mark((event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height);
  });
  byId('jewelry-anchor-set').onclick=()=>mark(Number(byId('jewelry-anchor-x').value)/100,Number(byId('jewelry-anchor-y').value)/100);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;
    invalidate();const version=revision;
    if(!decoded){status.textContent='Chọn và đợi đọc ảnh trước khi thử.';return;}
    const product=products.find(p=>p.id===select.value);
    const options={hand:byId('jewelry-hand').value,finger:byId('jewelry-finger').value,surface:byId('jewelry-surface').value,
      ears:byId('jewelry-ears').value,anchors:structuredClone(anchors),clearNeckline:byId('jewelry-clear-neck').checked};
    const input=decoded;busy=true;button.disabled=true;
    status.textContent='Đang tải model / nhận diện ảnh / dựng trang sức… Lần đầu có thể lâu hơn 10 giây.';
    // Keep an independent bitmap alive if the user replaces or clears the source mid-task.
    let bitmap;
    try {
      const copyStart=performance.now();bitmap=await createImageBitmap(input.image);
      const copyMs=performance.now()-copyStart;
      processor??=createPhotoJewelryProcessor();
      const generated=await processor.process(bitmap,product,options,input.image);
      if(version!==revision)return;
      resultUrl=URL.createObjectURL(generated.blob);result.src=download.href=resultUrl;
      byId('jewelry-after').hidden=download.hidden=save.hidden=false;
      save.disabled=false;
      record={id:crypto.randomUUID(),created:Date.now(),productIds:[product.id],blob:generated.blob};
      const times={decodeMs:input.decodeMs+copyMs,...generated.timings,totalMs:input.decodeMs+copyMs+generated.timings.totalMs};
      const timingList=byId('jewelry-timings');timingList.replaceChildren();
      const names={decodeMs:'Đọc ảnh',landmarkLoadMs:'Tải MediaPipe',landmarkDetectionMs:'Nhận diện',geometryMs:'Hình học',runtimeLoadMs:'Khởi tạo 3D',glbLoadMs:'Tải GLB',renderMs:'Dựng hình',exportMs:'Xuất PNG',totalMs:'Tổng xử lý'};
      for(const [key,label] of Object.entries(names)) {const item=document.createElement('li');item.textContent=label+': '+Math.round(times[key]??0)+' ms';timingList.append(item);}
      byId('jewelry-timing-details').hidden=false;
      status.textContent='Đã dựng ảnh thử 3D demo. Kiểm tra vị trí, kích thước và che khuất trước khi lưu. Không phải phép đo size thật.';
    } catch(error) {if(version===revision)status.textContent=error.message;}
    finally {bitmap?.close();busy=false;button.disabled=false;}
  });
  save.onclick=async()=>{
    if(!record||saveBusy)return;
    const current=record;saveBusy=true;save.disabled=true;
    try {
      const image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Không đọc được ảnh lưu.'));reader.readAsDataURL(current.blob);});
      const saved=await saveGalleryPhoto({id:current.id,created:current.created,productIds:current.productIds,image});
      if(record===current){status.textContent=saved?'Đã lưu ảnh vào thư viện trên thiết bị.':'Thư viện đã đủ 12 ảnh. Xóa một ảnh trước khi lưu.';save.disabled=saved;}
    } catch(error) {if(record===current){status.textContent='Không lưu được vào thư viện: '+error.message;save.disabled=false;}}
    finally {saveBusy=false;}
  };
  function clear() {
    invalidate();decoded?.image.close();decoded=undefined;anchors={};file.value='';
    processor?.close();processor=undefined;
    byId('jewelry-clear-neck').checked=false;source.width=source.height=1;byId('jewelry-before').hidden=true;
  }
  byId('jewelry-clear').onclick=clear;
  return {
    leave() {revision++;processor?.close();processor=undefined;if(busy)status.textContent='Đã hủy xử lý khi rời tab. Có thể thử lại sau khi lượt cũ kết thúc.';},
    dispose() {clear();processor?.close();processor=undefined;},
  };
}
