import {cartKey, categories, getProduct, getVariant, products} from './catalog.mjs';
import {escape, filterProducts, productCard, productDetails} from './storefront.mjs';

export function setupShop(state, {addCart, addTryOn, notify, persist}) {
  const byId = id => document.getElementById(id);
  const controls = ['query', 'price', 'finish', 'material', 'size', 'style', 'sort'];
  const dialog = byId('product-detail');
  let category = 'all';
  let collection = 'all';
  let page = 1;
  const pageSize = 6;

  for (const [field, values] of [
    ['finish', products.map(product => product.finish)],
    ['material', products.map(product => product.material)],
    ['size', products.flatMap(product => product.sizes)],
    ['style', products.flatMap(product => product.tags)],
  ]) {
    byId('catalog-' + field).append(new Option('Tất cả', ''));
    for (const value of new Set(values)) byId('catalog-' + field).append(new Option(value));
  }
  for (const field of controls) {
    byId('catalog-' + field).addEventListener(field === 'query' || field === 'price' ? 'input' : 'change', () => {
      page = 1;
      render();
    });
  }

  function render() {
    byId('filters').innerHTML = Object.entries(categories).map(([key, name]) =>
      '<button type="button" data-filter="' + key + '" aria-pressed="' + (key === category) + '">' + escape(name) + '</button>'
    ).join('');
    for (const tab of document.querySelectorAll('button[data-collection]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.collection === collection));
    }
    const settings = Object.fromEntries(controls.map(field => [field, byId('catalog-' + field).value]));
    const results = filterProducts({...settings, category, collection}, state.favorites);
    const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
    page = Math.min(page, pageCount);
    byId('catalog-results').textContent = String(results.length) + ' sản phẩm';
    byId('products').innerHTML = results.slice((page - 1) * pageSize, page * pageSize)
      .map(product => productCard(product, state.favorites, '', settings.size)).join('') ||
      '<p class="empty-state">Chưa có sản phẩm phù hợp với lựa chọn của bạn.</p>';
    byId('catalog-pagination').innerHTML = pageCount > 1 ? [
      '<button class="secondary" type="button" data-page="' + (page - 1) + '"' + (page === 1 ? ' disabled' : '') + '>Trang trước</button>',
      '<span class="pagination-pages" aria-label="Chọn trang">' + Array.from({length:pageCount}, (_, index) => index + 1).map(number =>
        '<button class="secondary" type="button" data-page="' + number + '"' + (number === page ? ' aria-current="page"' : '') + '>' + number + '</button>'
      ).join('') + '</span>',
      '<span>Trang ' + page + ' / ' + pageCount + '</span>',
      '<button class="secondary" type="button" data-page="' + (page + 1) + '"' + (page === pageCount ? ' disabled' : '') + '>Trang sau</button>',
    ].join('') : '';
  }

  function scrollCollectionIntoView() {
    const section = byId('shop');
    const header = document.querySelector('.site-header');
    const pinned = header && ['fixed', 'sticky'].includes(getComputedStyle(header).position);
    const headerOffset = pinned ? header.getBoundingClientRect().height + 16 : 0;
    const top = window.scrollY + section.getBoundingClientRect().top - headerOffset;
    window.scrollTo({top: Math.max(0, top), behavior: 'smooth'});
  }

  function chooseCollection(name) {
    collection = name;
    category = 'all';
    page = 1;
    for (const field of controls) byId('catalog-' + field).value = '';
    render();
  }

  function readSelection() {
    const select = byId('detail-variant');
    const product = getProduct(select?.dataset.product);
    const variant = getVariant(product, select?.value);
    return variant ? {product, variant} : null;
  }

  function updateAvailability() {
    const stock = readSelection()?.variant.stock ?? 0;
    byId('detail-stock').textContent = stock ? 'Còn ' + stock + ' sản phẩm mẫu' : 'Biến thể này đã hết hàng';
    byId('detail-add').disabled = byId('detail-buy').disabled = stock === 0;
  }

  function openDetail(id) {
    if (!getProduct(id)) return;
    byId('detail-content').innerHTML = productDetails(id, state.favorites);
    byId('detail-variant').addEventListener('change', updateAvailability);
    updateAvailability();
    if (!dialog.open) dialog.showModal();
    byId('detail-close').focus();
  }

  function refreshFavoriteButtons(id) {
    const product = getProduct(id);
    const favorite = state.favorites.includes(id);
    for (const button of document.querySelectorAll('[data-favorite="' + id + '"]')) {
      const label = (favorite ? 'Bỏ lưu ' : 'Lưu ') + product.name;
      button.setAttribute('aria-pressed', String(favorite));
      button.setAttribute('aria-label', label);
      button.title = label;
      button.textContent = favorite ? '♥' : '♡';
    }
  }

  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target === byId('detail-close')) dialog.close();
  });
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-collection],button');
    if (!control) return;
    const {dataset, id} = control;
    if (dataset.collection) chooseCollection(dataset.collection);
    if (dataset.filter) {
      category = dataset.filter;
      page = 1;
      render();
      byId('filters').querySelector('[data-filter="' + category + '"]').focus();
    }
    if (dataset.page) {
      page = Number(dataset.page);
      render();
      requestAnimationFrame(scrollCollectionIntoView);
    }
    if (dataset.detail) openDetail(dataset.detail);
    if (dataset.favorite && getProduct(dataset.favorite)) {
      const productId = dataset.favorite;
      const removing = state.favorites.includes(productId);
      state.favorites = removing ? state.favorites.filter(value => value !== productId) : [...state.favorites, productId];
      persist();
      if (collection === 'favorites' && removing) render();
      refreshFavoriteButtons(productId);
      notify(removing ? 'Đã bỏ khỏi mục yêu thích.' : 'Đã lưu vào mục yêu thích.');
    }
    if (dataset.try) {
      dialog.close();
      addTryOn(dataset.try);
    }
    if (id === 'detail-add' || id === 'detail-buy') {
      const selection = readSelection();
      if (!selection || !addCart(cartKey(selection.product, selection.variant))) return;
      if (id === 'detail-buy') {
        dialog.close();
        window.location.hash = 'cart';
      }
    }
  });

  render();
  return {
    render,
    recommendedCards(picks, size) {
      return picks.map(pick => {
        const product = getProduct(pick.id);
        return productCard(product, state.favorites, pick.reason, product.vtonCategory ? size : '');
      }).join('');
    },
  };
}
