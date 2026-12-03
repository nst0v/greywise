import sharp from 'sharp';

import { isValidImageUpload } from '@/modules/uploads/validation';

import { cropSchema } from './schemas';

export async function prepareAvatar(
  file: { data: Buffer; mimetype: string; size: number },
  cropInput: unknown,
) {
  const crop = cropSchema.safeParse(cropInput);
  if (!crop.success || file.size > 2 * 1024 * 1024 || !isValidImageUpload(file)) {
    return { ok: false, error: 'invalid_avatar' } as const;
  }
  try {
    const image = sharp(file.data, { limitInputPixels: 16_000_000, animated: false });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height) return { ok: false, error: 'invalid_avatar' } as const;
    const rotated = metadata.orientation && metadata.orientation >= 5;
    const width = rotated ? metadata.height : metadata.width;
    const height = rotated ? metadata.width : metadata.height;
    const size = crop.data.cropSize ?? Math.min(width, height);
    const left = crop.data.cropX ?? Math.floor((width - size) / 2);
    const top = crop.data.cropY ?? Math.floor((height - size) / 2);
    if (left + size > width || top + size > height)
      return { ok: false, error: 'invalid_avatar' } as const;
    const square = image.rotate().extract({ left, top, width: size, height: size });
    const [large, small] = await Promise.all([
      square.clone().resize(512, 512).webp({ quality: 85 }).toBuffer(),
      square.clone().resize(128, 128).webp({ quality: 85 }).toBuffer(),
    ]);
    return { ok: true, large, small } as const;
  } catch {
    return { ok: false, error: 'invalid_avatar' } as const;
  }
}
