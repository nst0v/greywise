import { describe, expect, it, vi } from 'vitest';

import { isEnabled } from '@/config/features';

import { authorizeMedia } from './authorize';

vi.mock('@/config/features', () => ({ isEnabled: vi.fn(() => true) }));

import type { ContentViewer } from '@/modules/access/viewer';

const published = { _status: 'published', minLevel: 0 };
function makeViewer(level: number | null, owners: Record<string, unknown> = {}) {
  const findByID = vi.fn(async ({ collection }: { collection: string }) => {
    const docs: Record<string, unknown> = {
      tracks: { ...published, id: 1, album: 2, audio: 3, minLevel: 2 },
      albums: { ...published, id: 2, isPublished: true },
      videos: { ...published, id: 1, provider: 'file', file: 3, minLevel: 2 },
      galleryItems: {
        ...published,
        id: 1,
        album: 2,
        photo: { relationTo: 'privateMedia', value: 3 },
        minLevel: 2,
      },
      galleryAlbums: { ...published, id: 2 },
      privateMedia: { id: 3, filename: 'secret.mp3', mimeType: 'audio/mpeg' },
      ...owners,
    };
    return docs[collection];
  });
  const viewer = {
    payload: { findByID },
    req: {},
    user: level === null ? null : { id: 7 },
    gateUser: level === null ? null : { id: 7, level },
  } as unknown as ContentViewer;
  return { viewer, findByID };
}

describe('protected media authorization', () => {
  it('returns 404 without a database read when a media feature is disabled', async () => {
    vi.mocked(isEnabled).mockReturnValue(false);
    try {
      for (const kind of ['audio', 'video', 'gallery'] as const) {
        const { viewer, findByID } = makeViewer(2);
        await expect(authorizeMedia(viewer, kind, 1)).rejects.toMatchObject({ status: 404 });
        expect(findByID).not.toHaveBeenCalled();
      }
    } finally {
      vi.mocked(isEnabled).mockReturnValue(true);
    }
  });
  it.each(['audio', 'video', 'gallery'] as const)(
    'denies guest and fan %s before reading file metadata',
    async (kind) => {
      for (const level of [null, 0, 1]) {
        const { viewer, findByID } = makeViewer(level);
        await expect(authorizeMedia(viewer, kind, 1)).rejects.toMatchObject({ status: 403 });
        expect(findByID).not.toHaveBeenCalledWith(
          expect.objectContaining({ collection: 'privateMedia' }),
        );
        expect(findByID).toHaveBeenCalledWith(
          expect.objectContaining({ overrideAccess: false, depth: 0 }),
        );
      }
    },
  );
  it('grants active entitlement and returns only a server-side file capability', async () => {
    const { viewer } = makeViewer(2);
    const result = await authorizeMedia(viewer, 'audio', 1);
    expect(result.file.filename).toBe('secret.mp3');
    expect(result.private).toBe(true);
  });
  it('checks parent levels and publication for both audio and gallery', async () => {
    for (const [kind, collection] of [
      ['audio', 'albums'],
      ['gallery', 'galleryAlbums'],
    ] as const) {
      for (const parent of [
        { ...published, isPublished: true, minLevel: 3 },
        { ...published, _status: 'draft', isPublished: true },
        { ...published, publishedAt: '2999-01-01', isPublished: true },
      ]) {
        const { viewer, findByID } = makeViewer(2, { [collection]: parent });
        await expect(authorizeMedia(viewer, kind, 1)).rejects.toMatchObject({
          status: expect.any(Number),
        });
        expect(findByID).not.toHaveBeenCalledWith(
          expect.objectContaining({ collection: 'privateMedia' }),
        );
      }
    }
    const { viewer } = makeViewer(2, { albums: { ...published, isPublished: false } });
    await expect(authorizeMedia(viewer, 'audio', 1)).rejects.toMatchObject({ status: 404 });
  });
  it('permits only derived gallery previews and refuses draft previews', async () => {
    const { viewer, findByID } = makeViewer(null, {
      privateMedia: { id: 3, filename: 'secret.jpg', mimeType: 'image/jpeg' },
    });
    await expect(authorizeMedia(viewer, 'gallery', 1, true)).resolves.toMatchObject({
      private: true,
    });
    expect(findByID).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'galleryItems', overrideAccess: true }),
    );
    const draft = makeViewer(null, { galleryItems: { ...published, _status: 'draft' } });
    await expect(authorizeMedia(draft.viewer, 'gallery', 1, true)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('does not deliver an external video ID through the hosted-file endpoint', async () => {
    const { viewer } = makeViewer(2, {
      videos: { ...published, provider: 'youtube', externalId: 'private-external-id' },
    });
    await expect(authorizeMedia(viewer, 'video', 1)).rejects.toMatchObject({ status: 404 });
  });
});
