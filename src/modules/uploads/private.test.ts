import { describe, expect, it } from 'vitest';

import { Media } from '@/collections/Media';
import { PrivateMedia } from '@/collections/PrivateMedia';
import { factoryUpload } from '@/testing/factories/media';

import { isValidPrivateUpload } from './private';

import type { CollectionBeforeOperationHook } from 'payload';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('schema private media upload boundary', () => {
  it('accepts the real image and PCM audio factory files', async () => {
    for (const collection of ['media', 'privateMedia']) {
      const file = await factoryUpload(collection, 'uk', 1);
      expect(isValidPrivateUpload(file)).toBe(true);
    }
  });

  it.each([
    ['audio/mpeg', bytes('ID3\0\0\0')],
    ['audio/mpeg', new Uint8Array([255, 251, 144, 0])],
    ['audio/wav', bytes('RIFFxxxxWAVE')],
    ['audio/ogg', bytes('OggSxxxx')],
    ['audio/mp4', bytes('xxxxftypM4A ')],
    ['video/mp4', bytes('xxxxftypisom')],
    ['video/webm', new Uint8Array([26, 69, 223, 163, 0])],
  ])('recognizes the declared %s magic bytes', (mimetype, data) => {
    expect(isValidPrivateUpload({ mimetype, data, size: data.length })).toBe(true);
  });

  it.each(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'video/mp4', 'video/webm'])(
    'rejects spoofed %s and truncated signatures',
    (mimetype) => {
      const data = bytes('<svg onload="alert(1)"/>');
      expect(isValidPrivateUpload({ mimetype, data, size: data.length })).toBe(false);
      expect(isValidPrivateUpload({ mimetype, data: data.slice(0, 1), size: 1 })).toBe(false);
    },
  );

  it('rejects SVG, unknown MIME, inconsistent file length, empty and oversized input', () => {
    const data = bytes('OggSxxxx');
    for (const value of [
      null,
      { mimetype: 'image/svg+xml', data: bytes('<svg/>'), size: 6 },
      { mimetype: 'text/html', data, size: data.length },
      { mimetype: 'audio/ogg', data, size: data.length + 1 },
      { mimetype: 'audio/ogg', data: new Uint8Array(), size: 0 },
      { mimetype: 'audio/ogg', data, size: 250 * 1024 * 1024 + 1 },
    ])
      expect(isValidPrivateUpload(value)).toBe(false);
  });
});

it.each([Media, PrivateMedia])(
  'checks replacement upload magic bytes on $slug updateByID',
  async (collection) => {
    const hook = collection.hooks?.beforeOperation?.[0];
    if (!hook) throw new Error('Missing upload validation hook');
    const data = bytes('<svg onload="alert(1)"/>');
    const input = {
      args: {},
      operation: 'updateByID',
      req: { i18n: { language: 'ru' }, file: { mimetype: 'video/mp4', data, size: data.length } },
    } as unknown as Parameters<CollectionBeforeOperationHook>[0];
    await expect(Promise.resolve().then(() => hook(input))).rejects.toMatchObject({ status: 400 });
  },
);
