import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { prepareForumImage } from './upload';

const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: '#ffffff' } })
  .png()
  .toBuffer();
describe('forum attachment preparation', () => {
  it('re-encodes a valid raster and strips original metadata', async () => {
    const result = await prepareForumImage(
      new File([new Uint8Array(png)], 'photo.png', { type: 'image/png' }),
    );
    const metadata = await sharp(result).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(20);
    expect(metadata.height).toBe(10);
    expect(metadata.exif).toBeUndefined();
  });
  it('rejects SVG, MIME mismatch and malformed data before storing anything', async () => {
    await expect(
      prepareForumImage(new File(['<svg/>'], 'photo.svg', { type: 'image/svg+xml' })),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      prepareForumImage(new File([new Uint8Array(png)], 'photo.jpg', { type: 'image/jpeg' })),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      prepareForumImage(
        new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'photo.png', {
          type: 'image/png',
        }),
      ),
    ).rejects.toMatchObject({ code: 'validation' });
  });
});
