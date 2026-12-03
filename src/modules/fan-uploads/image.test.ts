import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { hashDistance, processFanImage, validFanMagic } from './image';
import { initiateSchema, submitSchema } from './schemas';
import { validateVideoProbe } from './video';

describe('fan media processing', () => {
  it('strips camera EXIF and GPS from the original and every WebP/AVIF derivative and auto-orients', async () => {
    const fixture = await sharp({
      create: { width: 80, height: 40, channels: 3, background: '#557755' },
    })
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD0: { Make: 'Private camera' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '55/1 45/1 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '37/1 36/1 0/1',
        },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(fixture).metadata()).exif).toBeDefined();
    const result = await processFanImage(fixture);
    expect(Object.keys(result.variants)).toHaveLength(6);
    expect(result.blurhash).toBeTruthy();
    for (const bytes of [result.original, ...Object.values(result.variants)]) {
      const metadata = await sharp(bytes).metadata();
      expect(metadata.exif).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
      expect(metadata.orientation).toBeUndefined();
      expect(metadata.height).toBeGreaterThan(metadata.width ?? 0);
      expect(bytes.includes(Buffer.from('Private camera'))).toBe(false);
    }
    expect(hashDistance(result.perceptualHash, result.perceptualHash)).toBe(0);
  });
  it('requires matching magic bytes and rejects SVG, forged content types and oversize images', async () => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } })
      .png()
      .toBuffer();
    expect(validFanMagic(png, 'image/png')).toBe(true);
    expect(validFanMagic(png, 'image/jpeg')).toBe(false);
    expect(validFanMagic(Buffer.from('<svg/>'), 'image/png')).toBe(false);
    expect(
      initiateSchema.safeParse({
        filename: 'test.jpg',
        mimeType: 'image/jpeg',
        bytes: 10 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false);
  });
  it('enforces input duration and trim bounds with a real video stream', () => {
    const probe = {
      format: { duration: '29.9' },
      streams: [{ codec_type: 'video', width: 1080, height: 1920 }],
    };
    expect(validateVideoProbe(probe, true, 2, 20).duration).toBe(18);
    expect(() => validateVideoProbe({ ...probe, format: { duration: 61 } }, false)).toThrow();
    expect(() => validateVideoProbe({ ...probe, format: { duration: 31 } }, true)).toThrow();
    expect(() => validateVideoProbe(probe, true, 20, 10)).toThrow();
    expect(() => validateVideoProbe(probe, true, 0, 40)).toThrow();
  });
  it('rejects missing rights, adult public posts and overlong captions/text/tags', () => {
    const base = {
      kind: 'text',
      textBody: 'Our song',
      caption: '',
      language: 'uk',
      rightsConfirmed: true,
      isAdult: false,
    };
    expect(submitSchema.safeParse(base).success).toBe(true);
    expect(submitSchema.safeParse({ ...base, cityOptIn: true, city: 'kyiv' }).success).toBe(true);
    for (const extra of [
      { cityOptIn: true },
      { cityOptIn: true, city: 'Private street address' },
      { rightsConfirmed: false },
      { isAdult: true },
      { caption: 'x'.repeat(301) },
      { textBody: 'x'.repeat(3001) },
      { tags: ['a', 'b', 'c', 'd', 'e', 'f'] },
    ])
      expect(submitSchema.safeParse({ ...base, ...extra }).success).toBe(false);
    expect(
      submitSchema.safeParse({
        ...base,
        kind: 'link',
        externalUrl: 'https://youtube.com/watch?v=abc',
      }).success,
    ).toBe(true);
    expect(
      submitSchema.safeParse({
        ...base,
        kind: 'link',
        externalUrl: 'https://attacker.invalid/video',
      }).success,
    ).toBe(false);
  });
});
