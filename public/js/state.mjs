import {cartKey, getCartLine, getProduct} from './catalog.mjs';

const validProducts = values => [...new Set((Array.isArray(values) ? values : []).filter(getProduct))];

export function readState(storage) {
  try {
    const raw = JSON.parse(storage.getItem('atelier-v1') || '{}');
    const state = {cart: {}, fitting: validProducts(raw.fitting), favorites: validProducts(raw.favorites)};
    for (const [key, quantity] of Object.entries(raw.cart || {})) {
      if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 99) changeCart(state, key, quantity);
    }
    return state;
  } catch {
    return {cart: {}, fitting: [], favorites: []};
  }
}

export function changeCart(state, key, delta) {
  const line = getCartLine(key);
  if (!line || !Number.isSafeInteger(delta)) return false;
  const {product, variant} = line;
  const canonical = cartKey(product, variant);
  const previous = state.cart[canonical] ?? 0;
  const quantity = Math.max(0, Math.min(variant.stock, previous + delta));
  if (quantity === previous) return false;
  if (quantity) state.cart[canonical] = quantity;
  else delete state.cart[canonical];
  return true;
}

export function addFitting(state, id) {
  if (getProduct(id) && !state.fitting.includes(id)) state.fitting.push(id);
}

export function total(state) {
  return Object.entries(state.cart).reduce((sum, [key, quantity]) => {
    return sum + (getCartLine(key)?.product.price ?? 0) * quantity;
  }, 0);
}
