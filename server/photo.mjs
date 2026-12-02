const imagePattern = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function imageBytes(data) {
  if (typeof data !== 'string' || data.length >= 7_000_000) return null;
  const match = imagePattern.exec(data);
  if (!match || match[2].length % 4 !== 0) return null;
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length < 12 || bytes.length > 5_000_000) return null;
  if (match[1] === 'png' && bytes.subarray(0, 8).equals(pngSignature)) return bytes;
  if (match[1] === 'jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return bytes;
  if (match[1] === 'webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return bytes;
  return null;
}

export function validatePhotoRequest(input, getProduct) {
  const invalid = message => { throw Object.assign(new Error(message), {status:400}); };
  if (input?.consent !== true) invalid('Cần xác nhận quyền sử dụng và đồng ý gửi ảnh.');
  const person = imageBytes(input.person);
  if (!person) invalid('Ảnh người cần là PNG/JPEG/WebP hợp lệ, tối đa 5 MB.');
  const hasNew = 'top' in input || 'bottom' in input || 'dress' in input;
  const hasLegacy = 'productId' in input || 'garment' in input;
  if (hasNew && hasLegacy) invalid('Không trộn định dạng áo/quần với request cũ.');
  if(input.dress != null && (input.top != null || input.bottom != null)) invalid('Chọn đầm riêng, không kết hợp đầm với áo/quần.');
  const originals = [person];
  const productIds = [];
  const payload = {person:input.person};
  if (!hasNew && hasLegacy) {
    const product = getProduct(input.productId);
    const garment = imageBytes(input.garment);
    if (product?.category !== 'clothing' || !product.vtonCategory || !garment) invalid('Cần sản phẩm quần áo và ảnh hợp lệ.');
    originals.push(garment); productIds.push(product.id);
    Object.assign(payload,{garment:input.garment,category:product.vtonCategory});
  } else {
    for (const [slot, category, label] of [['top','tops','áo'],['bottom','bottoms','quần'],['dress','one-pieces','đầm/váy liền']]) {
      const item = input[slot];
      if (item == null) continue;
      if (typeof item !== 'object' || Array.isArray(item)) invalid('Lựa chọn '+label+' không hợp lệ.');
      const product = getProduct(item.productId);
      if (product?.category !== 'clothing' || product.vtonCategory !== category) invalid('Product ID không thuộc nhóm '+label+'.');
      const garment = imageBytes(item.garment);
      if (!garment) invalid('Ảnh '+label+' cần là PNG/JPEG/WebP hợp lệ, tối đa 5 MB.');
      originals.push(garment); productIds.push(product.id);
      payload[slot] = {garment:item.garment};
    }
    if (!payload.top && !payload.bottom && !payload.dress) invalid('Chọn ít nhất một áo, quần hoặc đầm/váy liền.');
  }
  return {payload, originals, productIds};
}
