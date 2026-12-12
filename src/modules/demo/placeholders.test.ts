import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import { isExampleFanKey, isExampleImage, replaceExampleImages } from './placeholders';

import type { Payload } from 'payload';

const storage = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('@/lib/s3', () => ({ getStorage: () => storage }));

const batch = '12345678-1234-1234-1234-123456789abc';

describe('example-only image replacement', () => {
  it('accepts marked reserved demo images and exact legacy factory files', () => {
    expect(isExampleImage({ demo: true, filename: `demo-${batch}-art-1.webp` })).toBe(true);
    expect(isExampleImage({ filename: 'demo-media-uk-1.png', width: 24, height: 24 })).toBe(true);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/4/paper.webp`)).toBe(true);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/4/motion.mp4`)).toBe(true);
  });
  it('preserves ordinary uploads and rejects ambiguous or unsafe paths', () => {
    expect(isExampleImage({ filename: `demo-${batch}-art-1.webp` })).toBe(false);
    expect(isExampleImage({ demo: true, filename: 'artist.webp' })).toBe(false);
    expect(isExampleImage({ demo: true, filename: `demo-${batch}-product-1.webp` })).toBe(false);
    expect(isExampleImage({ filename: 'my-demo-media-ru-1.png' })).toBe(false);
    expect(isExampleFanKey('fans/processed/user-1/paper.webp')).toBe(false);
    expect(isExampleFanKey(`fans/processed/demo-${batch}/../paper.webp`)).toBe(false);
  });

  it('updates only exact original bytes, keeps edited alt text and skips its own results', async () => {
    const source = await sharp({
      create: { width: 24, height: 24, channels: 3, background: { r: 233, g: 228, b: 220 } },
    })
      .png()
      .toBuffer();
    let current: Buffer = source;
    const fixture = {
      id: 1,
      filename: 'demo-media-ru-1.png',
      width: 24,
      height: 24,
      alt: { ru: 'Авторская подпись', uk: 'Навчальне зображення без людей' },
    };
    storage.send.mockImplementation(({ input }: { input: { Key: string } }) => ({
      ETag: 'original',
      Body: {
        transformToByteArray: () =>
          input.Key === fixture.filename ? current : Buffer.from('edited upload'),
      },
    }));
    const update = vi.fn();
    const write = ({
      file,
      ...metadata
    }: Record<string, unknown> & { file?: { data: Buffer } }) => {
      if (file) current = file.data;
      update(metadata);
    };
    const payload = {
      find: ({ collection }: { collection: string }) => ({
        docs:
          collection === 'media'
            ? [fixture, { ...fixture, id: 2, filename: 'demo-media-ru-2.png' }]
            : [],
      }),
      update: write,
    } as unknown as Payload;
    expect(await replaceExampleImages(payload)).toEqual({ images: 1, objects: 0 });
    expect(update).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: 1, data: {}, locale: 'ru' }));
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 1,
        data: { alt: expect.stringContaining('трамвай') },
        locale: 'uk',
      }),
    );
    expect(await replaceExampleImages(payload)).toEqual({ images: 0, objects: 0 });
    expect(update).toHaveBeenCalledTimes(2);
  });
});
