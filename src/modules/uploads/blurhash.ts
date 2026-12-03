import { encode } from 'blurhash';
import sharp from 'sharp';

import type { CollectionBeforeChangeHook } from 'payload';

export const prepareBlurhash: CollectionBeforeChangeHook = async ({ data, req }) => {
  if (!req.file || !req.file.mimetype.startsWith('image/')) return data;
  const { data: pixels, info } = await sharp(req.file.data)
    .rotate()
    .resize(32, 32, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    ...data,
    blurhash: encode(new Uint8ClampedArray(pixels), info.width, info.height, 4, 3),
  };
};
