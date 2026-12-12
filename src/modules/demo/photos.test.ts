import { describe, expect, it, vi } from 'vitest';

import { readDemoPhoto } from './assets';
import { clips, notes } from './blog';
import { uk } from './content.uk';
import { notePhoto } from './photo-catalog';
import { refreshPhotoReferences } from './photo-references';
import { demoPhoto, demoPhotos, fanPhotoCaption, photoAlt } from './photos';
import { originalFixture } from './placeholders';

import type { Payload } from 'payload';

describe('photographic demo fixtures', () => {
  it('uses the same photos for private wall files and linked media, including both featured captions', () => {
    expect(demoPhoto(98)).toBe('window');
    expect(demoPhoto(99)).toBe('notebook');
    expect(demoPhoto(74)).toBe('window');
    expect(demoPhoto(75)).toBe('notebook');
    for (let i = 0; i < 100; i++) expect(demoPhoto(i)).toBe(demoPhoto(i % 60));
    for (let i = 0; i < 12; i++) expect(demoPhoto(i, 'vip')).toBe(demoPhoto(i + 24));
    expect(fanPhotoCaption(99, 'uk', 'Коло в зошиті')).toBe('Коло в зошиті');
    expect(fanPhotoCaption(98, 'uk', 'Мій власний підпис')).toBe('Мій власний підпис');
    expect(fanPhotoCaption(49, 'uk', uk.wallCaptions[0])).toBe(uk.photoCaption.sea);
  });
  it('keeps new photos and edited uploads on subsequent runs', async () => {
    const data = await Promise.all(demoPhotos.map((photo) => readDemoPhoto(photo)));
    expect(new Set(data.map((file) => file.toString('base64'))).size).toBe(demoPhotos.length);
    for (const file of data) expect(originalFixture('paper.webp', file)).toBe(false);
    expect(originalFixture('motion.mp4', Buffer.from('custom video'))).toBe(false);
  });
  it('fills only original blank covers, preserving the lead drawing, travel poll, drafts and edited captions', async () => {
    const media = Array.from({ length: 60 }, (_, i) => ({
      id: i + 1,
      demo: true,
      filename: `demo-12345678-1234-1234-1234-123456789abc-art-${i}.webp`,
      alt: photoAlt(demoPhoto(i), 'ru'),
    }));
    const published = { demo: true, _status: 'published' };
    const posts = notes.map((note, index) => ({
      ...published,
      id: index + 1,
      series: note.series,
      format: note.format,
      title: { ru: note.ru[0], uk: note.uk[0] },
      excerpt: { ru: note.ru[1], uk: note.series === 'answers' ? 'Власна замітка' : note.uk[1] },
      cover: note.series === 'archive' ? 77 : null,
    }));
    const videos = clips.map((clip, i) => ({
      ...published,
      id: i + 1,
      externalId: 'demo-placeholder-vlog-' + i,
      title: { ru: clip.ru[0], uk: clip.uk[0] },
      description: { ru: clip.ru[1], uk: clip.uk[1] },
      poster: i === 1 ? 91 : null,
    }));
    const docs = { media, posts, videos, galleryItems: [] };
    const update = vi.fn();
    const payload = {
      find: ({ collection }: { collection: keyof typeof docs }) => ({ docs: docs[collection] }),
      findVersions: ({ collection }: { collection: 'posts' | 'videos' }) => ({
        docs: docs[collection].flatMap(({ id }) =>
          Array.from({ length: id === 3 ? 4 : 3 }, (_, i) => ({
            parent: id,
            latest: i === 0,
            version: { _status: i === 0 ? 'published' : 'draft' },
          })),
        ),
      }),
      update,
    } as unknown as Payload;
    expect(await refreshPhotoReferences(payload)).toEqual({ updated: 3 });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'posts', id: 2, data: { cover: 4 } }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'posts', id: 5, data: { cover: 7 } }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'videos', id: 1, data: { poster: 2 } }),
    );
    const photos = new Map(demoPhotos.map((name, i) => [name, i + 1]));
    expect(notePhoto(photos, 'stories')).toBeUndefined();
    expect(notePhoto(photos, 'together')).toBeUndefined();
  });
});
