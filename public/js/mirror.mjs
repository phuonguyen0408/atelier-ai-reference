import {CameraStudio} from './camera.mjs';
import {pointerCoordinates} from './gesture.mjs';
import {deleteGalleryPhoto, galleryPhotos, saveGalleryPhoto} from './gallery.mjs';
import {getProduct} from './catalog.mjs';

export function setupMirror({getProducts, move, addCart, addLook, current, notify}) {
  const byId = id => document.getElementById(id);
  const panel = byId('live');
  const stage = byId('camera-stage');
  const video = byId('camera');
  const pointer = byId('mirror-pointer');
  const controls = byId('mirror-gesture-controls');
  const status = byId('camera-status');
  const gallery = byId('snapshots');
  const galleryStatus = byId('gallery-status');
  const scales={};
  let timer;
  function cancelCapture(){
    clearInterval(timer);timer=undefined;byId('capture-countdown').hidden=true;
  }
  function scheduleCapture(delayed){
    if(!studio.stream || video.readyState<2)throw Error('Camera chưa sẵn sàng.');
    if(timer)return;
    if(!delayed){capture();return;}
    const output=byId('capture-countdown');
    const stream=studio.stream;
    let seconds=3;
    output.hidden=false;output.textContent=seconds;
    timer=setInterval(()=>{
      if(studio.stream!==stream || panel.hidden){cancelCapture();return;}
      if(--seconds){output.textContent=seconds;return;}
      cancelCapture();
      try{capture();}catch(error){notify(error.message);}
    },1000);
  }
  byId('performance-toggle').onchange=event=>{byId('performance').hidden=!event.target.checked;};
  byId('fit-scale').oninput=event=>{
    const product=current();
    if(!product)return;
    scales[product.id]=Number(event.target.value)/100;
    byId('fit-value').value=event.target.value+'%';
  };
  let preview;
  let gestureTarget;
  let galleryVersion = 0;

  const studio = new CameraStudio({
    video, canvas: byId('overlay'), placeholder: byId('camera-placeholder'),
    onStatus: message => {
      status.textContent = message;
      if(!studio.stream){cancelCapture();byId('performance').value='Đang chờ lớp 3D.';}
      controls.hidden = !studio.stream || !studio.tracking || !studio.gestures;
    },
    settings:()=>({quality:byId('render-quality').value,scales}),
    onMetrics:({fps,latency})=>{
      if(byId('performance-toggle').checked)byId('performance').value=fps.toFixed(1)+' ảnh/giây · tracking trung bình '+latency.toFixed(1)+' ms/khung';
    },
    onAction: handle,
    getProducts,
    onMirror: mirrored => stage.classList.toggle('unmirrored', !mirrored),
  });

  function productNames(ids) {
    return ids.map(id => getProduct(id)?.name).filter(Boolean).join(' · ') || 'Ảnh camera';
  }

  function clearPreview() {
    preview = undefined;
    byId('snapshot').removeAttribute('src');
    byId('snapshot-link').removeAttribute('href');
    for (const id of ['snapshot', 'snapshot-preview', 'snapshot-link', 'snapshot-save', 'snapshot-discard']) byId(id).hidden = true;
    byId('snapshot-save').disabled = false;
  }

  function capture() {
    preview = {...studio.capture(), created: Date.now(), id: crypto.randomUUID()};
    byId('snapshot').src = preview.image;
    byId('snapshot-link').href = preview.image;
    byId('snapshot-products').textContent = productNames(preview.productIds);
    for (const id of ['snapshot', 'snapshot-preview', 'snapshot-link', 'snapshot-save', 'snapshot-discard']) byId(id).hidden = false;
    byId('snapshot-save').disabled = false;
    notify('Ảnh đã chụp. Bạn có thể lưu hoặc tải xuống.');
  }

  function point(landmark) {
    const previous = gestureTarget;
    delete previous?.dataset.hovered;
    gestureTarget = null;
    const bounds = stage.getBoundingClientRect();
    const position = pointerCoordinates(landmark, bounds.width, bounds.height, video.videoWidth, video.videoHeight, studio.mirrored);
    pointer.hidden = !position;
    if (!position) return;
    pointer.style.left = position.x + 'px';
    pointer.style.top = position.y + 'px';
    const target = document.elementFromPoint(bounds.left + position.x, bounds.top + position.y)?.closest('[data-mirror-action]');
    if (target && controls.contains(target)) {
      gestureTarget = target;
      target.dataset.hovered = 'true';
    }
  }

  function handle(action, detail) {
    if (action === 'armed') {
      byId('gesture-status').textContent = detail ? 'Điều khiển cử chỉ đã kích hoạt.' : 'Giữ lòng bàn tay mở để kích hoạt.';
      return;
    }
    if (action === 'pointer') {
      point(detail);
      return;
    }
    const command = action === 'select' ? gestureTarget?.dataset.mirrorAction : action;
    try {
      if (command === 'next') move(1);
      if (command === 'prev') move(-1);
      if (command === 'capture') scheduleCapture(detail !== 'button' || byId('capture-delay').checked);
    } catch (error) {
      notify(error.message);
    }
  }

  async function renderGallery() {
    const version = ++galleryVersion;
    try {
      const records = await galleryPhotos();
      if (version !== galleryVersion) return;
      gallery.replaceChildren();
      for (const record of records) {
        const figure = document.createElement('figure');
        const image = document.createElement('img');
        image.src = record.image;
        image.loading = 'lazy';
        image.alt = productNames(record.productIds);
        const caption = document.createElement('figcaption');
        caption.textContent = image.alt;
        const actions = document.createElement('div');
        actions.className = 'actions';
        const download = document.createElement('a');
        download.className = 'button secondary';
        download.href = record.image;
        download.download = 'atelier-moment.jpg';
        download.textContent = 'Tải ảnh';
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'text-button';
        remove.textContent = 'Xóa';
        remove.setAttribute('aria-label', 'Xóa ảnh ' + new Date(record.created).toLocaleString('vi-VN'));
        remove.onclick = async () => {
          try {
            await deleteGalleryPhoto(record.id);
            await renderGallery();
          } catch {
            galleryStatus.textContent = 'Chưa xóa được ảnh. Vui lòng thử lại.';
          }
        };
        actions.append(download, remove);
        if(record.productIds.length){
          const buy=document.createElement('button');
          buy.type='button';buy.className='secondary';buy.textContent='Thêm bộ phối vào giỏ';
          buy.onclick=()=>addLook(record.productIds.map(id=>({id})));
          actions.append(buy);
        }
        figure.append(image, caption, actions);
        gallery.append(figure);
      }
      galleryStatus.textContent = records.length ? records.length + ' ảnh đã lưu trên thiết bị' : 'Chưa có ảnh đã lưu.';
    } catch {
      galleryStatus.textContent = 'Trình duyệt chưa cho phép mở thư viện ảnh local.';
    }
  }

  function isFullscreen() {
    return document.fullscreenElement === panel || panel.classList.contains('mirror-expanded');
  }

  function syncFullscreen() {
    const button = byId('mirror-toggle');
    button.textContent = isFullscreen() ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    button.setAttribute('aria-pressed', String(isFullscreen()));
    document.body.classList.toggle('mirror-open', panel.classList.contains('mirror-expanded'));
  }

  async function exitFullscreen() {
    panel.classList.remove('mirror-expanded');
    if (document.fullscreenElement === panel) await document.exitFullscreen().catch(() => {});
    syncFullscreen();
  }

  byId('mirror-toggle').onclick = async () => {
    if (isFullscreen()) {
      await exitFullscreen();
      return;
    }
    try {
      await panel.requestFullscreen();
    } catch {
      panel.classList.add('mirror-expanded');
    }
    syncFullscreen();
  };

  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('mirror-expanded')) void exitFullscreen();
  });

  byId('camera-start').onclick = async () => {
    try {
      await studio.start(byId('camera-facing').value);
    } catch (error) {
      const messages = {
        NotAllowedError: 'Trình duyệt đã từ chối quyền camera.',
        NotFoundError: 'Không tìm thấy camera.',
        NotReadableError: 'Không thể mở camera. Camera có thể đang được ứng dụng khác sử dụng.',
      };
      status.textContent = messages[error.name] ?? error.message;
    }
  };

  byId('camera-stop').onclick = () => studio.stop();
  byId('camera-facing').onchange = () => {
    if (studio.stream || studio.starting) studio.stop('Đã đổi camera. Nhấn Bật camera để mở lại.');
  };
  byId('gesture-start').onclick = async () => {
    try {
      await studio.enableTracking();
    } catch (error) {
      status.textContent = error.message;
    }
  };
  byId('tracking-stop').onclick = () => studio.disableTracking();
  byId('gesture-toggle').onchange = event => {
    studio.setGestures(event.target.checked);
    controls.hidden = !studio.stream || !studio.tracking || !studio.gestures;
  };
  controls.addEventListener('click', event => {
    const action = event.target.closest('[data-mirror-action]')?.dataset.mirrorAction;
    if (action) handle(action);
  });
  byId('prev').onclick = () => handle('prev');
  byId('next').onclick = () => handle('next');
  byId('capture').onclick = () => handle('capture','button');
  byId('live-cart').onclick = () => {
    if (current()) addCart(current().id);
    else notify('Chưa chọn món.');
  };
  byId('snapshot-discard').onclick = clearPreview;
  byId('snapshot-save').onclick = async event => {
    const record = preview;
    const button = event.currentTarget;
    if (!record || button.disabled) return;
    button.disabled = true;
    try {
      if (!await saveGalleryPhoto(record)) {
        galleryStatus.textContent = 'Thư viện đã có 12 ảnh. Bạn có thể xóa ảnh cũ để lưu thêm.';
        if (preview === record) button.disabled = false;
        return;
      }
      await renderGallery();
      notify('Đã lưu vào thư viện trên thiết bị.');
    } catch {
      galleryStatus.textContent = 'Không lưu được ảnh vào trình duyệt.';
      if (preview === record) button.disabled = false;
    }
  };

  return {
    syncSelection() {
      const product=current(), value=Math.round(100*(scales[product?.id] ?? 1));
      byId('fit-scale').disabled=!product?.model;
      byId('fit-scale').value=value;byId('fit-value').value=value+'%';
    },
    enter() { void renderGallery(); },
    leave() {
      cancelCapture();
      if (studio.stream || studio.starting || studio.tracking) studio.stop();
      void exitFullscreen();
    },
  };
}
