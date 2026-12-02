// Both the storefront and photo try-on must resolve the same catalog artwork.
export function productArtwork(product) {
  if (typeof product?.image === 'string' && product.image.startsWith('/images/')) {
    return {source: product.image, tile: null};
  }
  const index = product?.imageIndex;
  if (Number.isInteger(index) && index >= 0 && index < 8) {
    return {source: '/images/collection.jpg', tile: {column:index % 4, row:Math.floor(index / 4)}};
  }
  return null;
}
