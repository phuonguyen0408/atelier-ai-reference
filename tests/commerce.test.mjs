import test from 'node:test';
import assert from 'node:assert/strict';
import {checkout} from '../server/checkout.mjs';
import {changeCart, readState, total} from '../public/js/state.mjs';
import {filterProducts} from '../public/js/storefront.mjs';
import {products, getProduct} from '../public/js/catalog.mjs';
import {productArtwork} from '../public/js/product-art.mjs';

test('catalog artwork remains tied to products after catalog expansion', () => {
  assert.deepEqual(productArtwork(getProduct('c01')).tile, {column:1, row:1});
  assert.deepEqual(productArtwork(getProduct('c02')).tile, {column:2, row:1});
  assert.deepEqual(productArtwork(getProduct('c03')).tile, {column:3, row:1});
  assert.deepEqual(productArtwork(getProduct('n03')).tile, {column:2, row:0});
  for (const product of products.filter(item => item.category === 'clothing')) {
    assert.ok(productArtwork(product), product.id + ' needs clothing artwork');
  }
  assert.equal(productArtwork({imageIndex:20}), null);
  assert.equal(productArtwork({imageIndex:null}), null);
  assert.equal(productArtwork(getProduct('r03')), null);
});

test('checkout recalculates price and rejects combined quantities over stock', () => {
  const order = checkout([
    {key: 'r01', quantity: 2, price: 1},
    {key: 'r01:1', quantity: 1},
    {key: 'r01:2', quantity: 1},
  ]);
  assert.equal(order.mode, 'demo');
  assert.deepEqual(order.lines.map(({size, quantity}) => [size, quantity]), [['US 6', 3], ['US 7', 1]]);
  assert.equal(order.total, 2760000);
  assert.throws(() => checkout([{key: 'r01', quantity: 4}, {key: 'r01:1', quantity: 3}]), /vượt tồn kho/);
  assert.throws(() => checkout([{key: 'c02:3', quantity: 1}]), /vượt tồn kho/);
  assert.throws(() => checkout([{key: 'r01:nonexistent', quantity: 1}]), /không hợp lệ/);
});

test('old cart IDs and new variants restore to distinct canonical lines', () => {
  const state = readState({getItem: () => JSON.stringify({cart: {r01: 1, 'r01:1': 1, 'r01:2': 2, 'c02:3': 1}})});
  assert.deepEqual(state.cart, {r01: 2, 'r01:2': 2});
  assert.equal(changeCart(state, 'r01:2', 100), true);
  assert.equal(state.cart['r01:2'], 9);
  assert.equal(total(state), 7590000);
});

test('catalog search combines category, search, availability and price', () => {
  assert.deepEqual(filterProducts({category: 'ring', query: 'nhan vang', price: '690000', size: 'US 7'}, []).map(p => p.id), ['r01']);
  assert.deepEqual(filterProducts({category: 'all', collection: 'favorites', sort: 'price-asc'}, ['r01', 'c01']).map(p => p.id), ['c01', 'r01']);
  assert.deepEqual(filterProducts({category: 'clothing', query: 'noir', size: 'L'}, []), []);
});
