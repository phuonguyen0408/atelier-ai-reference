import {getProduct} from './catalog.mjs';
import {saveGalleryPhoto} from './gallery.mjs';

async function catalogGarment(productId) {
  const product = getProduct(productId);
  if (!product?.vtonCategory) throw Error('Chọn sản phẩm quần áo trước.');
  const sheet = new Image();
  sheet.src = '/images/collection.jpg';
  await sheet.decode();
  const tile = document.createElement('canvas');
  tile.width = Math.floor(sheet.naturalWidth / 4);
  tile.height = Math.floor(sheet.naturalHeight / 2);
  const x = product.imageIndex % 4 * tile.width;
  const y = Math.floor(product.imageIndex / 4) * tile.height;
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
  const before = byId('photo-before');
  const result = byId('photo-result');
  const status = byId('photo-status');
  const download = byId('photo-download');
  const person = byId('person');
  const garment = byId('garment');
  const clear = byId('photo-clear');
  const save = byId('photo-save');
  let record;
  save.onclick=async () => {
    if (!record || save.disabled) return;
    const active=record;
    save.disabled=true;
    try {
      const saved=await saveGalleryPhoto(active);
      if(record!==active)return;
      status.textContent=saved?'Đã lưu ảnh thử vào thư viện trên thiết bị.':'Thư viện đã đầy. Hãy xóa một ảnh rồi thử lại.';
      save.disabled=saved;
    } catch { if(record===active){save.disabled=false;status.textContent='Trình duyệt chưa lưu được ảnh.';} }
  };
  let source;
  let pending;

  function clearResult() {
    record=undefined;save.hidden=true;save.disabled=false;
    result.removeAttribute('src');
    result.hidden = byId('result-figure').hidden = download.hidden = true;
    download.removeAttribute('href');
  }

  function updateBefore() {
    if (source) URL.revokeObjectURL(source);
    source = validFile(person.files[0]) ? URL.createObjectURL(person.files[0]) : undefined;
    if (source) before.src = source;
    else before.removeAttribute('src');
    byId('before-figure').hidden = !source;
    clear.hidden = !(person.files.length || garment.files.length);
  }

  function resetAttempt() {
    pending?.abort();
    pending = undefined;
    button.disabled = false;
    clearResult();
    status.textContent = '';
  }

  form.addEventListener('change', event => {
    if (event.target.type !== 'checkbox' || !event.target.checked) {
      resetAttempt();
      updateBefore();
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.elements.consent.checked) return;
    const job = new AbortController();
    pending = job;
    const productId = byId('photo-product').value;
    clearResult();
    updateBefore();
    button.disabled = true;
    status.textContent = 'Đang xử lý ảnh…';
    try {
      const [personImage, garmentImage] = await Promise.all([dataUrl(person.files[0]), garment.files[0] ? dataUrl(garment.files[0]) : catalogGarment(productId)]);
      const generated = await request('/api/vton', {person: personImage, garment: garmentImage, productId, consent: true}, job.signal);
      if (job.signal.aborted) return;
      record={id:crypto.randomUUID(),created:Date.now(),image:generated.image,productIds:[productId]};
      save.hidden=false;
      result.src = download.href = generated.image;
      const extension = generated.image.match(/^data:image\/(jpeg|png|webp);/)?.[1];
      download.download = 'atelier-photo.' + (extension === 'jpeg' ? 'jpg' : extension || 'png');
      result.hidden = byId('result-figure').hidden = download.hidden = false;
      status.textContent = 'Đã có ảnh thử. Bạn có thể so sánh và tải xuống.';
    } catch (error) {
      if (!job.signal.aborted) status.textContent = error.message;
    } finally {
      if (pending === job) {
        pending = undefined;
        button.disabled = false;
      }
    }
  });

  clear.onclick = () => {
    resetAttempt();
    form.reset();
    updateBefore();
  };

  window.addEventListener('pagehide', () => {
    pending?.abort();
    if (source) URL.revokeObjectURL(source);
  });
}
