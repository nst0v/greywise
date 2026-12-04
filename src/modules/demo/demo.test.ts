import { readFile } from 'node:fs/promises';

import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import { isValidPrivateUpload } from '@/modules/uploads/private';

import { placeholderImage, placeholderVideo, silentAudio, uploadFile } from './assets';
import { validateDemoCopy } from './copy-validation';
import { assertDemoDatabase } from './guard';
import { demoField, protectDemoMarker } from './marker';
import { jsonReferencesDemo } from './purge';
import { demoWriter, demoContext, localizedRows } from './writer';

import type { CollectionBeforeValidateHook, Payload } from 'payload';

const marker = (
  data: Record<string, unknown>,
  context: Record<string, unknown> = {},
  originalDoc?: Record<string, unknown>,
) =>
  protectDemoMarker({
    data,
    originalDoc,
    req: { context, i18n: { language: 'ru' } },
  } as Parameters<CollectionBeforeValidateHook>[0]);

describe('fictional presentation fixtures', () => {
  it('keeps independently written locales, twelve personas and 400 unique replies', () => {
    expect(validateDemoCopy()).toEqual([]);
  });
  it('accepts only explicitly named local non-production databases', () => {
    expect(() =>
      assertDemoDatabase('postgresql://localhost/greywiese', 'development', 'reset'),
    ).not.toThrow();
    for (const [uri, mode] of [
      ['postgresql://example.invalid/greywiese', 'development'],
      ['postgresql://localhost/real_customer', 'development'],
      ['postgresql://localhost/greywiese', 'production'],
    ])
      expect(() => assertDemoDatabase(uri ?? '', mode ?? '', 'purge')).toThrow();
  });
  it('prevents clients and ordinary Local API callers from adding/removing the purge marker', () => {
    expect(() => marker({ demo: true })).toThrow();
    expect(() => marker({ demo: false }, {}, { demo: true })).toThrow();
    expect(() => marker({ demo: true }, { demoSeed: true })).not.toThrow();
    expect(demoField.access?.update).toBeTypeOf('function');
  });
  it('preserves array row IDs while changing localized text', () => {
    expect(
      localizedRows(
        { episodes: [{ title: 'Перший', lessons: [{ title: 'Дихання' }] }] },
        { episodes: [{ id: 'one', title: 'Первый', lessons: [{ id: 'two', title: 'Дыхание' }] }] },
      ),
    ).toEqual({
      episodes: [{ id: 'one', title: 'Перший', lessons: [{ id: 'two', title: 'Дихання' }] }],
    });
  });
  it('isolates mutable storage context between Local API writes', async () => {
    const create = vi.fn((options: { context: Record<string, unknown> }) => {
      options.context._payloadCloudStorage = { filename: 'first-file' };
      return Promise.resolve({ id: 1 });
    });
    const writer = demoWriter({ create } as unknown as Payload);
    await writer.create('media', { alt: 'one' });
    await writer.create('media', { alt: 'two' });
    expect(create.mock.calls[0]?.[0].context).not.toBe(create.mock.calls[1]?.[0].context);
    expect(demoContext).not.toHaveProperty('_payloadCloudStorage');
  });
  it('retains the stored flag during the trusted native password-reset operation', () => {
    expect(() =>
      protectDemoMarker({
        operation: 'update',
        data: { demo: true },
        req: { context: { authPasswordReset: true }, i18n: { language: 'ru' } },
      } as unknown as Parameters<CollectionBeforeValidateHook>[0]),
    ).not.toThrow();
  });
  it('finds embedded demo relationships without mistaking arbitrary numbers for links', () => {
    const ids = new Map([
      ['courses', new Set([7])],
      ['media', new Set([4])],
    ]);
    expect(
      jsonReferencesDemo(
        { root: { children: [{ fields: { blockType: 'courseCTA', course: 7 } }] } },
        ids,
      ),
    ).toBe(true);
    expect(
      jsonReferencesDemo({ root: { children: [{ relationTo: 'media', value: { id: 4 } }] } }, ids),
    ).toBe(true);
    expect(jsonReferencesDemo({ blockType: 'gallery', images: [4] }, ids)).toBe(true);
    expect(jsonReferencesDemo({ blockType: 'courseCTA', course: '7' }, ids)).toBe(true);
    expect(jsonReferencesDemo({ value: 7, price: 4, items: [{ course: 8 }] }, ids)).toBe(false);
  });
  it('generates white labeled raster placeholders and genuine eight-second silent audio', async () => {
    const image = await placeholderImage(128, 128);
    const other = await placeholderImage(128, 128);
    expect(image.equals(other)).toBe(true);
    const corner = await sharp(image)
      .extract({ left: 0, top: 0, width: 1, height: 1 })
      .raw()
      .toBuffer();
    expect([...corner]).toEqual([255, 255, 255]);
    expect((await sharp(image).stats()).channels[0]?.min).toBeLessThan(80);
    const metadata = await sharp(image).metadata();
    expect(metadata.width).toBe(128);
    expect(metadata.format).toBe('webp');
    const audio = silentAudio();
    expect(audio.length).toBe(128044);
    expect(audio.subarray(44).every((sample) => sample === 0)).toBe(true);
    expect(isValidPrivateUpload(uploadFile(audio, 'demo-silence.wav', 'audio/wav'))).toBe(true);
    const video = await placeholderVideo();
    expect(isValidPrivateUpload(uploadFile(video, 'demo-motion.mp4', 'video/mp4'))).toBe(true);
  });
  it('keeps the dedicated Ukrainian fixture files free of Russian-only letters', async () => {
    for (const file of ['content.uk.ts', 'forum.uk.ts'])
      expect(await readFile(new URL(file, import.meta.url), 'utf8')).not.toMatch(/[ыэъё]/iu);
  });
});
