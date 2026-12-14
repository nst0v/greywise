import { describe, expect, it, vi } from 'vitest';

import { postCoverOptions } from './post-cover';
import { coverPreviewSchema } from './schema';

import type { PayloadRequest } from 'payload';

describe('blog covers', () => {
  it('only offers photos, excluding avatars and old fan file references', async () => {
    const execute = vi.fn(async () => ({ rows: [{ id: 41 }, { id: null }, { id: 9 }] }));
    const req = { payload: { db: { drizzle: { execute } } } } as unknown as PayloadRequest;
    expect(await postCoverOptions(req)).toEqual({
      mimeType: { in: ['image/jpeg', 'image/png', 'image/webp'] },
      filename: { exists: true },
      uploadedBy: { exists: false },
      id: { not_in: [41, 9] },
    });
  });
  it('keeps only cover metadata for a preview and rejects non-image uploads', () => {
    const photo = { id: 4, filename: 'window.webp', mimeType: 'image/webp', alt: 'Вікно' };
    expect(coverPreviewSchema.parse({ ...photo, url: 'https://storage.invalid/' })).toEqual(photo);
    for (const invalid of [
      { filename: '' },
      { mimeType: 'video/mp4' },
      { mimeType: 'image/svg+xml' },
    ])
      expect(coverPreviewSchema.safeParse({ ...photo, ...invalid }).success).toBe(false);
  });
});
