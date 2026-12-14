import 'server-only';

import { readFile } from 'node:fs/promises';

import { locales } from '@/i18n/config';
import { localizedRows } from '@/modules/demo/writer';
import { isValidImageUpload } from '@/modules/uploads/validation';

import { blogCourse } from './blog-course';
import { blogCourseLegacyId, blogCourseSlug } from './blog-identity';

import type { Payload } from 'payload';

const portraits = [
  { ru: 'Серёжа у витрины', uk: 'Сергій біля вітрини' },
  { ru: 'Серёжа на лестнице в лучах солнца', uk: 'Сергій на освітлених сонцем сходах' },
  { ru: 'Портрет Серёжи у входа', uk: 'Портрет Сергія біля входу' },
] as const;

async function portrait(payload: Payload, transactionID: number | string, index: 0 | 1 | 2) {
  const alt = portraits[index];
  const data = await readFile(
    new URL(`../../../fixtures/blog-course/tariff${index + 1}.jpg`, import.meta.url),
  );
  const file = {
    data,
    name: `blog-tariff-${index + 1}.jpg`,
    mimetype: 'image/jpeg',
    size: data.length,
  };
  if (!isValidImageUpload(file)) throw new Error('Invalid tariff portrait');
  // Give every upload a fresh request so cloud storage never replays the preceding file.
  const media = await payload.create({
    collection: 'media',
    locale: 'ru',
    overrideAccess: true,
    depth: 0,
    req: { transactionID },
    file,
    data: { alt: alt.ru, focalX: 50, focalY: 25 },
  });
  await payload.update({
    collection: 'media',
    locale: 'uk',
    overrideAccess: true,
    depth: 0,
    req: { transactionID },
    id: media.id,
    data: { alt: alt.uk },
  });
  return media.id;
}

// Only the local seed installs this approved comparison. An earlier draft, translation,
// archived course or edited publication always takes precedence over the seed.
export async function seedBlogCourse(payload: Payload) {
  for (const locale of locales) {
    const existing = await payload.find({
      collection: 'courses',
      locale,
      fallbackLocale: false,
      draft: true,
      trash: true,
      overrideAccess: true,
      limit: 1,
      depth: 0,
      select: { slug: true },
      where: {
        or: [{ legacyId: { equals: blogCourseLegacyId } }, { slug: { equals: blogCourseSlug } }],
      },
    });
    if (existing.totalDocs) return;
  }
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Course transaction unavailable');
  try {
    const photos = [
      await portrait(payload, transactionID, 0),
      await portrait(payload, transactionID, 1),
      await portrait(payload, transactionID, 2),
    ] as const;
    const common = { collection: 'courses', overrideAccess: true, depth: 0 } as const;
    const ru = await payload.create({
      ...common,
      req: { transactionID },
      locale: 'ru',
      draft: true,
      data: { ...blogCourse('ru', photos), _status: 'draft' },
    });
    const uk = blogCourse('uk', photos);
    await payload.update({
      ...common,
      id: ru.id,
      req: { transactionID },
      locale: 'uk',
      draft: true,
      data: localizedRows(uk, ru) as typeof uk,
    });
    await payload.update({
      ...common,
      id: ru.id,
      req: { transactionID },
      locale: 'ru',
      data: { _status: 'published', publishedAt: new Date().toISOString() },
    });
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
