import { describe, expect, it, vi } from 'vitest';

import { enforcePrivateGalleryMedia } from './gallery-policy';

import type { CollectionBeforeChangeHook } from 'payload';

function args(slug: string, data: Record<string, unknown>, parentLevel = 1, items: unknown[] = []) {
  return {
    data,
    originalDoc: { id: 4 },
    collection: { slug },
    req: {
      i18n: { language: 'ru' },
      payload: {
        findByID: vi.fn(async () => ({ minLevel: parentLevel })),
        find: vi.fn(async () => ({ docs: items, hasNextPage: false })),
      },
    },
  } as unknown as Parameters<CollectionBeforeChangeHook>[0];
}

describe('gallery original storage invariants', () => {
  it('refuses a public photo inside a VIP parent even when the photo has level zero', async () => {
    await expect(
      enforcePrivateGalleryMedia(
        args('galleryItems', { album: 4, minLevel: 0, photo: { relationTo: 'media', value: 1 } }),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('accepts private originals and open public photos', async () => {
    await expect(
      enforcePrivateGalleryMedia(
        args('galleryItems', { album: 4, photo: { relationTo: 'privateMedia', value: 1 } }),
      ),
    ).resolves.toMatchObject({ album: 4 });
    await expect(
      enforcePrivateGalleryMedia(
        args('galleryItems', { album: 4, photo: { relationTo: 'media', value: 1 } }, 0),
      ),
    ).resolves.toMatchObject({ album: 4 });
  });
  it('refuses changing a gallery to VIP while public originals remain', async () => {
    await expect(
      enforcePrivateGalleryMedia(
        args('galleryAlbums', { minLevel: 1 }, 0, [{ photo: { relationTo: 'media', value: 1 } }]),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});
