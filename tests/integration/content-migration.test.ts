import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { importLegacyContent } from '@/modules/migration/importer';
import { legacyItemSchema } from '@/modules/migration/source';
import { userFactory } from '@/testing/factories/identity';

import type { LegacyItem } from '@/modules/migration/source';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let user: User;
let mediaDirectory: string;
const run = Date.now();
const slug = `migration-${run}`;
const image = `https://www.greywiese.blog/media/${slug}.png`;
const digest = createHash('sha256').update(image).digest('hex').slice(0, 32);
const items: LegacyItem[] = [
  legacyItemSchema.parse({
    id: `${slug}-post`,
    type: 'post',
    url: `https://greywiese.blog/${slug}/`,
    slug,
    title: 'История со сцены',
    html: `<h2>Перед концертом</h2><p>Запись из архива</p><img src="${image}" alt="Свет сцены"><table><tr><td>Сохранить</td></tr></table>`,
    publishedAt: '2021-02-03T10:00:00Z',
    categories: [`Рубрика ${run}`],
    tags: ['Архив'],
  }),
  legacyItemSchema.parse({
    id: `${slug}-course`,
    type: 'course',
    url: `https://www.greywiese.blog/${slug}-course/`,
    slug: `${slug}-course`,
    title: 'Сохранённый курс',
    html: '<h2>Первый эпизод</h2><p>Остался в черновике</p>',
    courseData: {
      episodes: [
        {
          number: 1,
          title: 'Первый звук',
          summary: 'Начинаем с дыхания',
          lessons: [{ title: 'Дыхание' }],
        },
      ],
      stats: [{ value: '4', label: 'Эпизода' }],
      audienceChecklist: [{ text: 'Хочу петь' }],
      outcomes: [{ text: 'Запись песни' }],
      tariffs: [
        {
          name: 'В своём темпе',
          style: 'paper',
          status: 'available',
          features: [{ text: 'Записи', tooltip: 'Можно повторить', included: true }],
          prices: [
            { currency: 'RUB', amount: 10000 },
            { currency: 'UAH', amount: 5000 },
          ],
        },
      ],
    },
  }),
];

beforeAll(async () => {
  payload = await getPayloadClient();
  user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', run % 1_000_000_000, 'artist'),
  });
  mediaDirectory = await mkdtemp(path.join(os.tmpdir(), 'greywiese-migration-'));
  await mkdir(path.join(mediaDirectory, 'media'));
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#ffffff' } })
    .png()
    .toBuffer();
  await writeFile(path.join(mediaDirectory, 'media', `${slug}.png`), png);
}, 30_000);

afterAll(async () => {
  try {
    if (payload) {
      for (const collection of ['posts', 'courses'] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { legacyId: { in: items.map((item) => item.id) } },
        });
      await payload.delete({
        collection: 'redirects',
        overrideAccess: true,
        where: { fromPath: { like: `/${slug}` } },
      });
      await payload.delete({
        collection: 'postCategories',
        overrideAccess: true,
        where: { title: { equals: `Рубрика ${run}` } },
      });
      await payload.delete({
        collection: 'media',
        overrideAccess: true,
        where: { filename: { like: `legacy-${digest}` } },
      });
      if (user) await payload.delete({ collection: 'users', overrideAccess: true, id: user.id });
    }
  } finally {
    if (mediaDirectory) await rm(mediaDirectory, { recursive: true, force: true });
    await payload?.destroy();
  }
}, 30_000);

describe('real draft migration idempotency', () => {
  it('imports media, terms and original dates, then updates the same drafts and redirects', async () => {
    const options = { dryRun: false, mediaDirectory };
    const first = await importLegacyContent({ items, skipped: [] }, options, { payload, user });
    expect(first.failed).toEqual([]);
    expect(first.created).toHaveLength(2);
    expect(first.redirects).toHaveLength(4);
    const second = await importLegacyContent({ items, skipped: [] }, options, { payload, user });
    expect(second.failed).toEqual([]);
    expect(second.created).toEqual([]);
    expect(second.updated).toHaveLength(2);
    const posts = await payload.find({
      collection: 'posts',
      locale: 'ru',
      overrideAccess: true,
      draft: true,
      depth: 0,
      where: { legacyId: { equals: `${slug}-post` } },
    });
    expect(posts.totalDocs).toBe(1);
    expect(posts.docs[0]).toMatchObject({
      slug,
      _status: 'draft',
      publishedAt: '2021-02-03T10:00:00.000Z',
      tags: [{ text: 'Архив' }],
    });
    expect(JSON.stringify(posts.docs[0]?.body)).toContain('"type":"upload"');
    expect(JSON.stringify(posts.docs[0])).toContain('Unknown markup <table>');
    const publicPosts = await payload.find({
      collection: 'posts',
      overrideAccess: false,
      where: { slug: { equals: slug } },
    });
    expect(publicPosts.docs).toEqual([]);
    const media = await payload.find({
      collection: 'media',
      overrideAccess: true,
      where: { filename: { like: `legacy-${digest}` } },
    });
    expect(media.totalDocs).toBe(1);
    expect(media.docs[0]).toMatchObject({ alt: 'Свет сцены', mimeType: 'image/png' });
    expect(
      (
        await payload.count({
          collection: 'redirects',
          overrideAccess: true,
          where: { fromPath: { like: `/${slug}` } },
        })
      ).totalDocs,
    ).toBe(4);
  }, 60_000);

  it('refuses fans and reports slug conflicts without overwriting existing documents', async () => {
    await expect(
      importLegacyContent(
        { items, skipped: [] },
        { dryRun: false },
        { payload, user: { ...user, roles: ['fan'] } },
      ),
    ).rejects.toThrow('administrator');
    const collision = { ...items[0], id: `${slug}-collision` };
    const source = legacyItemSchema.parse(collision);
    const report = await importLegacyContent(
      { items: [source], skipped: [] },
      { dryRun: false, mediaDirectory },
      { payload, user },
    );
    expect(report.failed[0]?.error).toContain('Slug already belongs');
    expect(
      (
        await payload.count({
          collection: 'posts',
          overrideAccess: true,
          where: { legacyId: { equals: source.id } },
        })
      ).totalDocs,
    ).toBe(0);
  }, 30_000);

  it('preserves translated shared rows and artist-entered fields when Russian source is imported again', async () => {
    const course = (
      await payload.find({
        collection: 'courses',
        locale: 'ru',
        user,
        overrideAccess: false,
        draft: true,
        depth: 0,
        limit: 1,
        where: { legacyId: { equals: `${slug}-course` } },
      })
    ).docs[0];
    const post = (
      await payload.find({
        collection: 'posts',
        locale: 'ru',
        user,
        overrideAccess: false,
        draft: true,
        depth: 0,
        limit: 1,
        where: { legacyId: { equals: `${slug}-post` } },
      })
    ).docs[0];
    if (!course || !post) throw new Error('Missing imported fixture');
    const episodes = course.episodes?.map((row) => ({
      ...row,
      title: 'Перший звук',
      summary: 'Починаємо з дихання',
      lessons: row.lessons?.map((lesson) => ({ ...lesson, title: 'Дихання' })),
    }));
    const tariffs = course.tariffs?.map((row) => ({
      ...row,
      name: 'У своєму ритмі',
      seatsLeft: 3,
      features: row.features?.map((feature) => ({
        ...feature,
        text: 'Записи українською',
        tooltip: 'Можна повертатися',
      })),
    }));
    await payload.update({
      collection: 'courses',
      id: course.id,
      locale: 'uk',
      user,
      overrideAccess: false,
      draft: true,
      data: {
        title: 'Збережений курс',
        slug: `${slug}-kurs`,
        episodes,
        tariffs,
        stats: course.stats?.map((row) => ({ ...row, label: 'Епізоди' })),
        audienceChecklist: course.audienceChecklist?.map((row) => ({
          ...row,
          text: 'Хочу співати',
        })),
        outcomes: course.outcomes?.map((row) => ({ ...row, text: 'Запис пісні' })),
      },
    });
    await payload.update({
      collection: 'posts',
      id: post.id,
      locale: 'uk',
      user,
      overrideAccess: false,
      draft: true,
      data: {
        title: 'Історія зі сцени',
        slug: `${slug}-istoriia`,
        tags: post.tags?.map((tag) => ({ ...tag, text: 'Архів' })),
      },
    });
    const rerun = await importLegacyContent(
      { items, skipped: [] },
      { dryRun: false, mediaDirectory },
      { payload, user },
    );
    expect(rerun.failed).toEqual([]);
    const translated = await payload.findByID({
      collection: 'courses',
      id: course.id,
      locale: 'uk',
      fallbackLocale: false,
      user,
      overrideAccess: false,
      draft: true,
      depth: 0,
    });
    expect(translated).toMatchObject({
      title: 'Збережений курс',
      episodes: [
        {
          id: course.episodes?.[0]?.id,
          title: 'Перший звук',
          summary: 'Починаємо з дихання',
          lessons: [{ title: 'Дихання' }],
        },
      ],
      stats: [{ label: 'Епізоди' }],
      audienceChecklist: [{ text: 'Хочу співати' }],
      outcomes: [{ text: 'Запис пісні' }],
      tariffs: [
        {
          id: course.tariffs?.[0]?.id,
          name: 'У своєму ритмі',
          seatsLeft: 3,
          features: [{ text: 'Записи українською', tooltip: 'Можна повертатися' }],
        },
      ],
    });
    expect(
      (
        await payload.findByID({
          collection: 'posts',
          id: post.id,
          locale: 'uk',
          fallbackLocale: false,
          user,
          overrideAccess: false,
          draft: true,
          depth: 0,
        })
      ).tags,
    ).toMatchObject([{ id: post.tags?.[0]?.id, text: 'Архів' }]);
  }, 30_000);
});
