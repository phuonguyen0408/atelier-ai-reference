// Executed inside Chrome by browser-smoke. Source fixture is synthetic, tracking is real.
export async function jewelryPhotoUIFixture(orientationUri) {
  const ui=window.smoke;
  ui.get('[data-mode="jewelry-photo"]').click();
  ui.check(!ui.get('#jewelry-photo').hidden&&ui.get('#photo').hidden&&ui.get('#live').hidden,'Three independent fitting panels');
  ui.check(!ui.get('#camera').srcObject,'Jewelry opened a webcam');
  const catalog=await fetch('/api/products').then(r=>r.json());
  for(const category of ['ring','bracelet','necklace','earrings']) {
    const select=ui.get('#jewelry-category');select.value=category;select.dispatchEvent(new Event('change',{bubbles:true}));
    ui.check([...ui.get('#jewelry-product').options].filter(o=>o.value).every(o=>catalog.find(p=>p.id===o.value)?.category===category),'Jewelry filter');
    ui.check(ui.get('#jewelry-hand-options').hidden!==['ring','bracelet'].includes(category),'Hand controls');
  }
  const {decodeJewelryPhoto}=await import('/js/jewelry-photo.mjs');
  const image=document.createElement('canvas');image.width=120;image.height=80;image.getContext('2d').fillRect(0,0,120,80);
  const blob=await new Promise(resolve=>image.toBlob(resolve,'image/png'));
  const file=new File([blob],'landmark-negative-fixture.png',{type:'image/png'});
  const decoded=await decodeJewelryPhoto(file);ui.check(decoded.image.width===120&&decoded.image.height===80,'Aspect ratio decode');decoded.image.close();
  const oriented=await decodeJewelryPhoto(new File([await fetch(orientationUri).then(r=>r.blob())],'orientation6.jpg',{type:'image/jpeg'}));
  ui.check(oriented.image.width===120&&oriented.image.height===80,'EXIF 6 orientation');
  const probe=document.createElement('canvas');probe.width=120;probe.height=80;probe.getContext('2d').drawImage(oriented.image,0,0);
  const pixel=probe.getContext('2d').getImageData(110,10,1,1).data;
  ui.check(pixel[0]>200&&pixel[1]<40,'EXIF coordinate mapping or unexpected mirroring');oriented.image.close();
  const transfer=new DataTransfer();transfer.items.add(file);ui.get('#jewelry-person').files=transfer.files;
  ui.get('#jewelry-person').dispatchEvent(new Event('change',{bubbles:true}));
  await ui.waitFor(()=>!ui.get('#jewelry-before').hidden,'Jewelry preview');
  ui.get('#jewelry-clear').click();ui.check(ui.get('#jewelry-before').hidden&&ui.get('#jewelry-after').hidden,'Jewelry clear');
  const bad=new DataTransfer();bad.items.add(new File(['spoof'],'spoof.png',{type:'image/png'}));
  ui.get('#jewelry-person').files=bad.files;ui.get('#jewelry-person').dispatchEvent(new Event('change',{bubbles:true}));
  await ui.waitFor(()=>ui.text('#jewelry-status').includes('không khớp'),'Jewelry invalid signature');
  ui.check(ui.get('#jewelry-after').hidden,'Invalid input produced result');
  ui.get('#jewelry-clear').click();
  ui.get('[data-mode="photo"]').click();
  ui.check(!ui.get('#photo').hidden&&ui.get('#jewelry-photo').hidden,'Return to clothing');
}

export async function jewelryPhotoFailureFixture(uri) {
  const {createImageTracker,createJewelryRenderer}=await import('/js/jewelry-photo-runtime.mjs');
  const {decodeJewelryPhoto}=await import('/js/jewelry-photo.mjs');
  const photo=await decodeJewelryPhoto(new File([await fetch(uri).then(r=>r.blob())],'fixture.jpg',{type:'image/jpeg'}));
  const tracker=createImageTracker();let blocked=false;
  try {await tracker.detect(photo.image,'ring');}catch(error){blocked=error.message.includes('Không tải được');}
  finally {tracker.close();photo.image.close();}
  window.smoke.check(blocked,'Jewelry model failure was not surfaced');
  const original=HTMLCanvasElement.prototype.getContext;let webgl=false;
  HTMLCanvasElement.prototype.getContext=function(name,...args){return name.startsWith('webgl')?null:original.call(this,name,...args);};
  try {await createJewelryRenderer();}catch(error){webgl=error.message.includes('WebGL');}
  finally {HTMLCanvasElement.prototype.getContext=original;}
  window.smoke.check(webgl,'Jewelry missing WebGL was not surfaced');
  return true;
}

export async function jewelryPhotoActualFixture(uri,armsDownUri) {
  const {decodeJewelryPhoto,createPhotoJewelryProcessor}=await import('/js/jewelry-photo.mjs');
  const {products}=await import('/js/catalog.mjs');
  const {createImageTracker}=await import('/js/jewelry-photo-runtime.mjs');
  const bytes=await fetch(uri).then(r=>r.blob());
  const decoded=await decodeJewelryPhoto(new File([bytes],'synthetic-source.jpg',{type:'image/jpeg'}));
  const armsDown=await decodeJewelryPhoto(new File([await fetch(armsDownUri).then(r=>r.blob())],'synthetic-arms-down.jpg',{type:'image/jpeg'}));
  const frames={},processor=createPhotoJewelryProcessor({trackerFactory:()=>{
    const tracker=createImageTracker();return {async detect(image,category){const frame=await tracker.detect(image,category);frames[category]=frame;return frame;},close:()=>tracker.close()};
  }}),cases={};
  const encode=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});
  try {
    for(const [name,id,options] of [
      ['ring','r01',{finger:'ring',surface:'palm'}],
      ['ring-index','r02',{finger:'index',surface:'palm'}],
      ['ring-repeat','r01',{finger:'ring',surface:'palm'}],
      ['bracelet','b01',{surface:'palm'}],
      ['bracelet-arms-down','b01',{surface:'back'}],
      ['necklace','n01',{clearNeckline:true}],
      ['earrings','e01',{anchors:{left:{x:.385,y:.299},right:{x:.695,y:.299}}}],
    ]) {
      try {
        const input=name==='bracelet-arms-down'?armsDown:decoded;
        const result=await processor.process(input.image,products.find(p=>p.id===id),options);
        cases[name]={status:'RENDERED_REQUIRES_VISUAL_REVIEW',source:name==='bracelet-arms-down'?'tests/fixtures/vton/person.jpg':'tests/fixtures/jewelry/person.jpg',timings:{decodeMs:input.decodeMs,...result.timings},matches:result.matches,image:await encode(result.blob)};
      } catch(error) {cases[name]={status:'REJECTED',message:error.message};}
    }
    window.smoke.check(cases['ring-repeat'].timings?.glbCacheHit&&cases['ring-repeat'].timings?.landmarkCacheHit,'Repeated ring did not reuse GLB and landmarks');
    // Exercise the actual UI, download and existing IndexedDB path with a real render.
    const ui=window.smoke;ui.get('[data-mode="jewelry-photo"]').click();
    const selected=ui.get('#jewelry-category');selected.value='necklace';selected.dispatchEvent(new Event('change',{bubbles:true}));
    const upload=new DataTransfer();upload.items.add(new File([bytes],'synthetic-source.jpg',{type:'image/jpeg'}));
    ui.get('#jewelry-person').files=upload.files;ui.get('#jewelry-person').dispatchEvent(new Event('change',{bubbles:true}));
    await ui.waitFor(()=>!ui.get('#jewelry-before').hidden,'Actual jewelry source');
    ui.get('#jewelry-clear-neck').checked=true;ui.get('#jewelry-try').click();
    const deadline=performance.now()+30000;
    while(ui.get('#jewelry-try').disabled&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,100));
    ui.check(!ui.get('#jewelry-after').hidden,'Actual jewelry UI failed: '+ui.text('#jewelry-status'));
    ui.check(ui.get('#jewelry-download').href.startsWith('blob:')&&ui.get('#jewelry-download').download.endsWith('.png'),'Jewelry PNG download');
    ui.get('#jewelry-save').click();await ui.waitFor(()=>ui.text('#jewelry-status').includes('Đã lưu'),'Jewelry gallery');
    const gallery=await import('/js/gallery.mjs'),saved=await gallery.galleryPhotos();
    const record=saved.find(r=>r.productIds.join(',')==='n01');ui.check(record?.image.startsWith('data:image/png'),'Real jewelry gallery record');
    await gallery.deleteGalleryPhoto(record.id);
    selected.value='ring';selected.dispatchEvent(new Event('change',{bubbles:true}));
    ui.check(ui.get('#jewelry-after').hidden&&ui.get('#jewelry-download').hidden,'Stale jewelry result');
    ui.check(!ui.get('#camera').srcObject,'Still inference opened camera');
    ui.get('#jewelry-clear').click();ui.get('[data-mode="photo"]').click();
    return {source:'ImageGen synthetic input, no jewelry; actual MediaPipe IMAGE + GLB rendering',cases,frames,ui:'PASS real render / download / gallery / stale clear / no webcam'};
  } finally {processor.close();decoded.image.close();armsDown.image.close();}
}
