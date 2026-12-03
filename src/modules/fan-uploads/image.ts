import { encode } from 'blurhash';
import sharp from 'sharp';

import { isValidImageUpload } from '@/modules/uploads/validation';

export function validFanMagic(data: Buffer, mimeType: string) {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(mimeType))
    return isValidImageUpload({ data, mimetype: mimeType, size: data.length });
  const type = data.subarray(4, 8).toString('ascii');
  if (['image/heic', 'image/heif'].includes(mimeType))
    return (
      type === 'ftyp' &&
      ['heic', 'heix', 'hevc', 'hevx', 'mif1'].includes(data.subarray(8, 12).toString('ascii'))
    );
  if (mimeType === 'video/webm') return [26, 69, 223, 163].every((v, i) => data[i] === v);
  return ['video/mp4', 'video/quicktime'].includes(mimeType) && type === 'ftyp';
}
export function perceptualHash(pixels: Uint8Array) {
  let hash = 0n;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      hash = (hash << 1n) | BigInt((pixels[y * 9 + x] ?? 0) > (pixels[y * 9 + x + 1] ?? 0) ? 1 : 0);
  return hash.toString(16).padStart(16, '0');
}
export function hashDistance(a: string, b: string) {
  if (!/^[a-f0-9]{16}$/u.test(a) || !/^[a-f0-9]{16}$/u.test(b)) return 65;
  let bits = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  while (bits) {
    count += Number(bits & 1n);
    bits >>= 1n;
  }
  return count;
}
export async function processFanImage(data: Buffer) {
  const original = await sharp(data, { limitInputPixels: 40_000_000, animated: false })
    .rotate()
    .webp({ quality: 95 })
    .toBuffer();
  const variants: Record<string, Buffer> = {};
  for (const size of [320, 800, 1600]) {
    const resized = sharp(original).resize(size, size, { fit: 'inside', withoutEnlargement: true });
    variants[String(size)] = await resized.clone().webp({ quality: 85 }).toBuffer();
    variants[`${size}-avif`] = await resized.clone().avif({ quality: 55 }).toBuffer();
  }
  const { data: pixels, info } = await sharp(original)
    .resize(32, 32, { fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const gray = await sharp(original).resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer();
  return {
    original,
    variants,
    blurhash: encode(new Uint8ClampedArray(pixels), info.width, info.height, 4, 3),
    perceptualHash: perceptualHash(gray),
  };
}
