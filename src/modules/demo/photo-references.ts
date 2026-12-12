import 'server-only';

import { clips, notes } from './blog';
import { ru } from './content.ru';
import { uk } from './content.uk';
import { blogPhotos, clipPhoto, notePhoto } from './photo-catalog';
import { demoPhoto, photoAlt } from './photos';
import { demoContext } from './writer';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

type Collection = 'posts' | 'videos' | 'galleryItems';

function matches(field: unknown, russian: string | undefined, ukrainian: string | undefined) {
  return Boolean(
    russian &&
    ukrainian &&
    field &&
    typeof field === 'object' &&
    Reflect.get(field, 'ru') === russian &&
    Reflect.get(field, 'uk') === ukrainian,
  );
}

async function initialVersions(payload: Payload, collection: Collection, ids: number[]) {
  const versions = await payload.findVersions({
    collection,
    overrideAccess: true,
    depth: 0,
    sort: '-id',
    limit: 250,
    where: { parent: { in: ids } },
  });
  const result = new Map<number, number>();
  if (versions.hasNextPage) return result;
  for (const version of versions.docs) {
    if (typeof version.parent !== 'number') continue;
    const count = result.get(version.parent);
    if (!count && (!version.latest || version.version._status !== 'published')) continue;
    result.set(version.parent, (count ?? 0) + 1);
  }
  return result;
}

export async function refreshPhotoReferences(payload: Payload) {
  const photos = await blogPhotos(payload);
  let updated = 0;
  const shared = { overrideAccess: true, depth: 0, context: { ...demoContext } } as const;
  for (const collection of ['posts', 'videos', 'galleryItems'] as const) {
    const result = await payload.find({
      collection,
      overrideAccess: true,
      depth: 1,
      draft: true,
      locale: 'all',
      fallbackLocale: false,
      limit: 60,
      where: { demo: { equals: true } },
    });
    if (!result.docs.length || result.hasNextPage) continue;
    const initial = await initialVersions(
      payload,
      collection,
      result.docs.map((d) => d.id),
    );
    for (const doc of result.docs) {
      if (!doc.demo || doc._status !== 'published' || doc.deletedAt) continue;
      const count = initial.get(doc.id);
      if (count !== 3 && !(count === 4 && 'externalId' in doc && doc.thread)) continue;
      if ('series' in doc) {
        const note = notes.find((n) => n.series === doc.series);
        if (
          !note ||
          doc.cover ||
          doc.format !== note.format ||
          !matches(doc.title, note.ru[0], note.uk[0]) ||
          !matches(doc.excerpt, note.ru[1], note.uk[1])
        )
          continue;
        const cover = notePhoto(photos, note.series);
        if (!cover) continue;
        await payload.update({ ...shared, collection: 'posts', id: doc.id, data: { cover } });
      } else if ('externalId' in doc) {
        const clipIndex = clips.findIndex(
          (_, index) => doc.externalId === 'demo-placeholder-vlog-' + index,
        );
        const clip = clips[clipIndex];
        if (clip) {
          const poster = clipPhoto(photos, clipIndex);
          if (
            !poster ||
            doc.poster ||
            !matches(doc.title, clip.ru[0], clip.uk[0]) ||
            !matches(doc.description, clip.ru[1], clip.uk[1])
          )
            continue;
          await payload.update({ ...shared, collection: 'videos', id: doc.id, data: { poster } });
        } else {
          const index = ru.videos.findIndex(
            (_, i) => doc.externalId === 'demo-placeholder-' + (i + 1),
          );
          if (
            index < 0 ||
            !matches(doc.title, ru.videos[index], uk.videos[index]) ||
            !matches(doc.description, ru.previousVideoNotes[index], uk.previousVideoNotes[index])
          )
            continue;
          for (const locale of ['ru', 'uk'] as const) {
            const description = (locale === 'ru' ? ru : uk).videoNotes[index];
            await payload.update({
              ...shared,
              collection: 'videos',
              id: doc.id,
              locale,
              data: { description },
            });
          }
        }
      } else if ('photo' in doc) {
        const file = doc.photo.value;
        if (typeof file === 'number' || !file.demo) continue;
        const match = /^demo-[\da-f-]{36}-(art|vip)-(\d+)\.webp$/u.exec(file.filename ?? '');
        if (!match) continue;
        const index = Number(match[2]) - (match[1] === 'vip' ? 0 : 12);
        if (
          index < 0 ||
          index >= 12 ||
          !matches(doc.caption, ru.captions[index % 6], uk.captions[index % 6])
        )
          continue;
        const photo = demoPhoto(Number(match[2]), match[1] === 'vip' ? 'vip' : 'art');
        for (const locale of ['ru', 'uk'] as const satisfies readonly Locale[]) {
          await payload.update({
            ...shared,
            collection: 'galleryItems',
            id: doc.id,
            locale,
            data: { caption: photoAlt(photo, locale) },
          });
        }
      } else continue;
      updated++;
    }
  }
  return { updated };
}
