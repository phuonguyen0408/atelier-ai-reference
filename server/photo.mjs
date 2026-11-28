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
