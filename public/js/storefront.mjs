import {categories, getProduct, money, products} from './catalog.mjs';
import {productArtwork} from './product-art.mjs';

const entity = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const escape = value => String(value ?? '').replace(/[&<>"']/g, character => entity[character]);

const normalize = text => String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/đ/g, 'd');

function matchesSearch(product, query) {
  const keywords = [product.name, product.description, product.material, product.finish, categories[product.category], ...product.tags];
  const text = normalize(keywords.join(' '));
  return normalize(query).trim().split(/\s+/).every(token => token && text.includes(token));
}

export function filterProducts({category, collection, query, finish, material, size, style, price, sort}, favorites) {
  const results = products.filter(product =>
    (category === 'all' || product.category === category) &&
    (collection !== 'new' || product.newArrival) &&
    (collection !== 'best' || product.bestSeller) &&
    (collection !== 'favorites' || favorites.includes(product.id)) &&
    (!query || matchesSearch(product, query)) &&
    (!finish || product.finish === finish) &&
    (!material || product.material === material) &&
    (!size || product.variants.some(variant => variant.size === size && variant.stock > 0)) &&
    (!style || product.tags.includes(style)) &&
    (!price || product.price <= Number(price))
  );
  if (sort === 'price-asc') results.sort((first, second) => first.price - second.price);
  if (sort === 'price-desc') results.sort((first, second) => second.price - first.price);
  return results;
}

export function productImage(product) {
  const artwork = productArtwork(product);
  if (!artwork) return '<span class="product-art product-art-missing">Ảnh sản phẩm đang cập nhật</span>';
  if (!artwork.tile) return '<img class="product-art product-photo" src="' + escape(artwork.source) +
    '" alt="Ảnh minh họa ' + escape(product.name) + '" loading="lazy">';
  const {column, row} = artwork.tile;
  return '<span class="product-art" role="img" aria-label="' + escape(product.description) +
    '" style="--column:' + (column * 100 / 3) + '%;--row:' + (row * 100) + '%"></span>';
}

function favoriteButton(product, favorites) {
  const pressed = favorites.includes(product.id);
  const label = (pressed ? 'Bỏ lưu ' : 'Lưu ') + product.name;
  return '<button type="button" class="favorite" data-favorite="' + product.id + '" aria-pressed="' + pressed +
    '" aria-label="' + escape(label) + '" title="' + escape(label) + '">' + (pressed ? '♥' : '♡') + '</button>';
}

export function productCard(product, favorites, reason = '', size = '') {
  const variant = product.variants.find(item => (size ? item.size === size : true) && item.stock > 0);
  const key = variant && variant.id !== product.variants[0].id ? product.id + ':' + variant.id : product.id;
  return '<article class="product"><div class="product-media">' +
    '<button type="button" class="product-open" data-detail="' + product.id + '" aria-label="Xem ' + escape(product.name) + '">' +
    productImage(product) + '</button>' + favoriteButton(product, favorites) + '</div>' +
    '<div class="product-copy"><p class="eyebrow">' + categories[product.category] + '</p>' +
    '<h3><button type="button" class="text-button" data-detail="' + product.id + '">' + escape(product.name) + '</button></h3>' +
    '<p class="muted">' + escape(product.description) + '</p><b>' + money(product.price) + '</b>' +
    (reason ? '<p class="muted product-reason">' + escape(reason) + '</p>' : '') +
    '<div class="actions"><button type="button" data-cart="' + key + '" ' + (variant ? '' : 'disabled') + '>+ Giỏ hàng</button>' +
    '<button type="button" class="secondary" data-fit="' + product.id + '">+ Phòng thử</button></div></div></article>';
}

export function productDetails(id, favorites) {
  const product = getProduct(id);
  if (!product) return '';
  const options = product.variants.map(variant =>
    '<option value="' + variant.id + '"' + (variant.stock ? '' : ' disabled') + '>' +
    escape(variant.size) + (variant.stock ? '' : ' · Hết hàng') + '</option>'
  ).join('');
  const fitting = product.model ? (product.vtonCategory ? 'Mẫu áo 3D demo qua camera' : 'Mẫu trang sức 3D demo qua camera') :
    product.vtonCategory ? 'Thử bằng ảnh khi dịch vụ xử lý đã sẵn sàng' : 'Có thể lưu vào danh sách phòng thử';
  const related = products.filter(item => item.id !== id && item.category !== product.category && item.tags.some(tag => product.tags.includes(tag))).slice(0, 3);
  return '<div class="detail-grid">' + productImage(product) + '<div class="detail-copy">' +
    '<p class="eyebrow">' + categories[product.category] + '</p><h2 id="detail-title">' + escape(product.name) + '</h2>' +
    '<strong class="detail-price">' + money(product.price) + '</strong><p>' + escape(product.description) + '</p>' +
    '<dl><div><dt>Chất liệu</dt><dd>' + escape(product.material) + '</dd></div>' +
    '<div><dt>Màu</dt><dd>' + escape(product.finish) + '</dd></div>' +
    '<div><dt>Phòng thử</dt><dd>' + escape(fitting) + '</dd></div></dl>' +
    '<label>Kích thước<select id="detail-variant" data-product="' + id + '">' + options + '</select></label>' +
    '<p id="detail-stock" class="muted" role="status"></p><div class="actions">' +
    '<button id="detail-add" type="button">Thêm vào giỏ</button>' +
    '<button id="detail-buy" type="button" class="secondary">Mua ngay</button>' +
    '<button type="button" class="secondary" data-try="' + id + '">Đến phòng thử</button>' +
    favoriteButton(product, favorites) + '</div></div></div>' +
    (related.length ? '<div class="detail-related"><h3>Phối cùng</h3><div class="actions">' + related.map(item =>
      '<button class="secondary" type="button" data-detail="' + item.id + '">' + escape(item.name) + '</button>'
    ).join('') + '</div></div>' : '');
}
