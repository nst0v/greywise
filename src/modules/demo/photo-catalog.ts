import { demoPhoto, photoAlt } from './photos';

import type { DemoPhoto } from './photos';
import type { PostSeries } from '@/modules/feed/series';
import type { Payload } from 'payload';

type Photos = Map<DemoPhoto, number>;

// Keep the lead illustration and the independently maintained travel poll intact.
const notePhotos: Partial<Record<PostSeries, DemoPhoto>> = {
  backstage: 'studio',
  week: 'window',
  answers: 'backstage',
  fans: 'notebook',
  archive: 'sky',
};

export function notePhoto(photos: Photos, series: PostSeries) {
  const name = notePhotos[series];
  return name && photos.get(name);
}

export function clipPhoto(photos: Photos, index: number) {
  const name = (['street', 'coffee', 'notebook'] as const)[index];
  return name && photos.get(name);
}

export async function blogPhotos(payload: Payload): Promise<Photos> {
  const photos: Photos = new Map();
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    depth: 0,
    locale: 'ru',
    limit: 60,
    sort: 'id',
    where: { demo: { equals: true }, filename: { contains: '-art-' } },
  });
  for (const media of result.docs) {
    const match = /^demo-[\da-f-]{36}-art-(\d+)\.webp$/u.exec(media.filename ?? '');
    if (!match || !media.demo) continue;
    const name = demoPhoto(Number(match[1]));
    if (media.alt === photoAlt(name, 'ru') && !photos.has(name)) photos.set(name, media.id);
  }
  return photos;
}
