import {cartKey, categories, getCartLine, getProduct, getVariant, products, money} from './catalog.mjs';
import {readState, changeCart, addFitting, total} from './state.mjs';
import {setupMirror} from './mirror.mjs';
import {setupPhotoFitting} from './photo.mjs';
import {escape} from './storefront.mjs';
import {setupShop} from './shop.mjs';
import {setupStylist} from './stylist.mjs';

const byId = id => document.getElementById(id);
async function refreshCatalog() {
  const response = await fetch('/api/products',{cache:'no-store'});
  if (!response.ok) throw Error('Chưa tải được tồn kho. Vui lòng tải lại trang.');
  const catalog = await response.json();
  products.splice(0, products.length, ...catalog);
}
try { await refreshCatalog(); }
catch (error) { byId('catalog-results').textContent=error.message; throw error; }
const state = readState(localStorage);
let active = 0;
let toastTimer;

function notify(message) {
  byId('toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { byId('toast').textContent = ''; }, 2500);
}

function persist() {
  try {
    localStorage.setItem('atelier-v1', JSON.stringify(state));
  } catch {
    // The current session remains usable when browser storage is unavailable.
  }
  renderState();
}

function current() {
  return getProduct(state.fitting[active]);
}

function renderCartRow([key, quantity]) {
  const {product, variant} = getCartLine(key);
  const options = product.variants.map(option =>
    '<option value="' + option.id + '"' + (option.id === variant.id ? ' selected' : '') +
    (option.stock ? '' : ' disabled') + '>' + escape(option.size) + '</option>'
  ).join('');
  return '<div class="cart-row"><div class="cart-item-name"><b>' + escape(product.name) +
    '</b><span class="muted">' + money(product.price) + ' / món</span></div>' +
    '<label>Kích thước<select data-cart-variant="' + key + '">' + options + '</select></label>' +
    '<div class="actions"><button class="secondary" data-delta="-1" data-id="' + key + '" aria-label="Giảm số lượng">−</button>' +
    '<span>' + quantity + '</span><button class="secondary" data-delta="1" data-id="' + key + '" aria-label="Tăng số lượng"' +
    (quantity >= variant.stock ? ' disabled' : '') + '>+</button></div><strong>' + money(product.price * quantity) + '</strong>' +
    '<div class="actions"><button class="text-button" data-fit="' + product.id + '">Đưa vào phòng thử</button>' +
    '<button class="text-button" data-delta="-' + quantity + '" data-id="' + key + '">Xóa</button></div></div>';
}

function renderState() {
  if (active >= state.fitting.length) active = 0;
  byId('cart-count').textContent = Object.values(state.cart).reduce((sum, quantity) => sum + quantity, 0);
  byId('cart-total').textContent = money(total(state));
  byId('cart-items').innerHTML = Object.entries(state.cart).map(renderCartRow).join('') ||
    '<p class="muted">Giỏ hàng đang trống.</p>';
  byId('fitting-list').innerHTML = state.fitting.map((id, index) =>
    '<div><button class="secondary" data-select="' + index + '" aria-pressed="' + (index === active) + '">' +
    escape(getProduct(id).name) + '</button><button class="secondary" data-remove="' + id +
    '" aria-label="Xóa ' + escape(getProduct(id).name) + ' khỏi phòng thử">×</button></div>'
  ).join('') || '<p class="muted">Chưa có sản phẩm trong phòng thử.</p>';
  const photoProduct = byId('photo-product');
  const previous = photoProduct.value;
  photoProduct.innerHTML = state.fitting.map(getProduct).filter(product => product.vtonCategory).map(product =>
    '<option value="' + product.id + '">' + escape(product.name) + '</option>'
  ).join('') || '<option value="">Thêm quần áo vào phòng thử trước</option>';
  if ([...photoProduct.options].some(option => option.value === previous)) photoProduct.value = previous;
  mirror.syncSelection();
  const product = current();
  byId('active-product').textContent = product ?
    'Đang chọn: ' + product.name + ' · ' + categories[product.category] + ' · ' +
    (product.model ? 'mẫu GLB qua camera' : 'chưa có mẫu camera 3D') : 'Chưa chọn sản phẩm.';
}

function addCart(key) {
  if (!changeCart(state, key, 1)) {
    notify('Biến thể đã đạt số lượng có sẵn trong giỏ.');
    return false;
  }
  persist();
  notify('Đã thêm vào giỏ hàng.');
  return true;
}

function addTryOn(id) {
  const product = getProduct(id);
  addFitting(state, id);
  active = state.fitting.indexOf(id);
  persist();
  showMode(product.model ? 'live' : 'photo');
  if (product.vtonCategory) byId('photo-product').value = id;
  location.hash = 'fitting';
  notify('Đã chọn ' + product.name + ' trong phòng thử.');
}

function move(delta) {
  if (!state.fitting.length) {
    notify('Thêm món vào phòng thử trước.');
    return;
  }
  active = (active + delta + state.fitting.length) % state.fitting.length;
  renderState();
}

const mirror = setupMirror({
  current, move, addCart, notify, addLook:(picks)=>addLookToCart(picks),
  getProducts() {
    const selected = current();
    if (!byId('try-on-combine').checked) return selected?.model ? [selected] : [];
    const categories = new Map();
    for (const product of [selected, ...state.fitting.map(getProduct)]) {
      if (product?.model && !categories.has(product.category)) categories.set(product.category, product);
    }
    return [...categories.values()];
  },
});

function showMode(mode) {
  for (const id of ['photo', 'live']) byId(id).hidden = id !== mode;
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.classList.toggle('active', button.dataset.mode === mode);
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  });
  if (mode === 'photo') mirror.leave();
  else mirror.enter();
}

const shop = setupShop(state, {addCart, addTryOn, notify, persist});

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const {cart, fit, delta, id, select, remove, mode} = button.dataset;
  if (cart) addCart(cart);
  if (fit) {
    addFitting(state, fit);
    persist();
    notify('Đã thêm vào phòng thử.');
  }
  if (delta && changeCart(state, id, Number(delta))) persist();
  if (select !== undefined) {
    active = Number(select);
    renderState();
  }
  if (remove) {
    const selected = current()?.id;
    state.fitting = state.fitting.filter(productId => productId !== remove);
    active = Math.max(0, state.fitting.indexOf(selected));
    persist();
  }
  if (mode) showMode(mode);
});

byId('cart-items').addEventListener('change', event => {
  const sourceKey = event.target.dataset.cartVariant;
  if (!sourceKey) return;
  const {product, variant: previous} = getCartLine(sourceKey);
  const next = getVariant(product, event.target.value);
  const quantity = state.cart[sourceKey];
  if (!next || next.id === previous.id || !quantity) return;
  const destinationKey = cartKey(product, next);
  if (quantity + (state.cart[destinationKey] ?? 0) > next.stock) {
    event.target.value = previous.id;
    notify('Biến thể đã chọn chưa có đủ số lượng.');
    return;
  }
  changeCart(state, destinationKey, quantity);
  changeCart(state, sourceKey, -quantity);
  persist();
});

async function request(url, body, signal) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Có lỗi xảy ra.');
  return data;
}

function addLookToCart(picks, size) {
    const keys = picks.map(pick => {
      const product = getProduct(pick.id);
      const variant = product.variants.find(option => option.stock &&
        (!product.vtonCategory || !size || option.size === size));
      return variant && cartKey(product, variant);
    });
    if (keys.some(key => !key || (state.cart[key] ?? 0) >= getCartLine(key).variant.stock)) {
      notify('Có biến thể đã đạt tồn kho. Hãy chọn từng món hoặc thay đổi kích thước.');
      return;
    }
    for (const key of keys) changeCart(state, key, 1);
    persist();
    location.hash = 'cart';
    notify('Đã thêm bộ phối vào giỏ.');
  }

setupStylist({
  request,
  renderCards: shop.recommendedCards,
  addOutfitToCart:addLookToCart,
  addOutfitToFitting(picks) {
    for (const pick of picks) addFitting(state, pick.id);
    persist();
    location.hash = 'fitting';
    notify('Đã thêm bộ phối vào phòng thử.');
  },
});

setupPhotoFitting(request);

let pendingOrder;
try {pendingOrder=JSON.parse(sessionStorage.getItem('atelier-pending-order'));}catch{}
byId('checkout').onclick = async event => {
  const items = Object.entries(state.cart).map(([key, quantity]) => ({key, quantity}));
  const status = byId('checkout-status');
  if (!items.length) {
    status.textContent = 'Giỏ hàng đang trống.';
    return;
  }
  const button = event.currentTarget;
  button.disabled = true;
  status.textContent = 'Đang kiểm tra giá và tồn kho…';
  try {
    const basket = JSON.stringify(items);
    if (pendingOrder?.basket !== basket) pendingOrder = {basket, id:crypto.randomUUID()};
    try { sessionStorage.setItem('atelier-pending-order',JSON.stringify(pendingOrder)); } catch {}
    const order = await request('/api/checkout', {items, requestId:pendingOrder.id});
    for (const {key,quantity} of items) changeCart(state,key,-quantity);
    persist();
    pendingOrder = null;
    try { sessionStorage.removeItem('atelier-pending-order'); } catch {}
    try { await refreshCatalog(); shop.render(); renderState(); } catch { notify('Tải lại trang để cập nhật tồn kho.'); }
    status.textContent = 'Đơn hàng mô phỏng ' + order.id + ' · ' + money(order.total);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

window.addEventListener('pagehide', () => mirror.leave());
window.addEventListener('hashchange', () => {
  if (location.hash !== '#fitting') mirror.leave();
});
renderState();
