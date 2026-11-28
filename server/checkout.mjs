import {randomUUID} from 'node:crypto';
import {cartKey, getCartLine} from '../public/js/catalog.mjs';

export function checkout(items, resolveLine = getCartLine) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error('Giỏ hàng cần có từ 1 đến 50 dòng sản phẩm.');
  }
  const order = new Map();
  for (const item of items) {
    const {key, quantity} = item ?? {};
    const selection = typeof key === 'string' && resolveLine(key);
    if (!selection || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw new Error('Biến thể hoặc số lượng trong giỏ hàng không hợp lệ.');
    }
    const {product, variant} = selection;
    const id = cartKey(product, variant);
    const combined = quantity + (order.get(id)?.quantity ?? 0);
    if (combined > variant.stock) {
      throw new Error('Số lượng vượt tồn kho mẫu của ' + product.name + ' (' + variant.size + ').');
    }
    order.set(id, {
      productId: product.id,
      name: product.name,
      variantId: variant.id,
      sku: variant.sku,
      size: variant.size,
      quantity: combined,
      unitPrice: product.price,
      subtotal: combined * product.price,
    });
  }
  const lines = [...order.values()];
  return {
    mode: 'demo',
    id: 'ATL-' + randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase(),
    lines,
    total: lines.reduce((sum, item) => sum + item.subtotal, 0),
  };
}
