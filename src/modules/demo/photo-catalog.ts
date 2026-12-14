import { demoPhoto, photoAlt } from './photos';

import type { DemoPhoto } from './photos';
import type { Payload } from 'payload';

type Photos = Map<DemoPhoto, number>;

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
