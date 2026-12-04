import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { legacyItemSchema, legacyRedirects } from '@/modules/migration/source';
import { lexicalText } from '@/testing/factories/content';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';
import { cleanupContentFixture as cleanup } from './content-fixture-cleanup';

import type { Course, Post } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

const allowed = [
  'users',
  'media',
  'postCategories',
  'courses',
  'posts',
  'events',
  'news',
  'videos',
  'redirects',
] as const;
const recordsSchema = z.array(
  z.object({ collection: z.enum(allowed), id: z.number().int().positive() }),
);
async function create(payload: Payload, visual = false) {
  if (
    env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
  )
    throw new Error('Content fixtures require a local test database.');
  const suffix = randomUUID();
  const records: { collection: CollectionSlug; id: number }[] = [];
  const remember = <T extends { id: number }>(collection: CollectionSlug, doc: T): T => {
    records.push({ collection, id: doc.id });
    return doc;
  };
  const published = { _status: 'published' as const, publishedAt: '2026-01-01T10:00:00.000Z' };
  try {
    const author = remember(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
          ...(visual ? { nickname: 'hardening_artist' } : {}),
        },
      }),
    );
    const buffer = await sharp({
      create: { width: 640, height: 800, channels: 3, background: { r: 120, g: 115, b: 80 } },
    })
      .png()
      .toBuffer();
    const image = remember(
      'media',
      await payload.create({
        collection: 'media',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: { alt: 'Свет в окне' },
        file: {
          data: buffer,
          size: buffer.length,
          mimetype: 'image/png',
          name: `content-e2e-${suffix}.png`,
        },
      }),
    );
    await payload.update({
      collection: 'media',
      id: image.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: { alt: 'Світло у вікні' },
    });
    const category = remember(
      'postCategories',
      await payload.create({
        collection: 'postCategories',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: { title: 'Из дневника', slug: `diary-${suffix}`, _status: 'draft' },
      }),
    );
    await payload.update({
      collection: 'postCategories',
      id: category.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: { title: 'Із щоденника', slug: `shchodennyk-${suffix}` },
    });
    await payload.update({
      collection: 'postCategories',
      id: category.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const course = remember(
      'courses',
      await payload.create({
        collection: 'courses',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: {
          title: 'Голос рядом',
          slug: `voice-${suffix}`,
          _status: 'draft',
          promise: 'Записать свою первую песню',
          description: lexicalText('Будем слушать и пробовать.'),
          status: 'available',
          cover: image.id,
          externalCheckoutUrl: 'https://checkout.example.invalid/course',
          minLevelDiscount: 1,
          episodes: [
            {
              number: 1,
              title: 'Начало',
              summary: 'Первые звуки',
              releaseDate: '2027-01-03T10:00:00Z',
              cover: image.id,
              body: lexicalText('Открытый урок'),
              isFreePreview: true,
            },
          ],
          stats: [{ value: '4', label: 'встречи' }],
          audienceChecklist: [{ text: 'Хочу петь своим голосом' }],
          outcomes: [{ text: 'Запись, в которой узнаю себя' }],
          tariffs: [
            {
              name: 'Рядом',
              style: 'paper',
              features: [
                { text: 'Все встречи', tooltip: 'Запись остаётся с вами', included: true },
              ],
              prices: [
                { currency: 'RUB', amount: 100000, vipAmount: 90000 },
                { currency: 'UAH', amount: 50000, vipAmount: 45000 },
              ],
              seatsLeft: 4,
              seatsTotal: 8,
              status: 'available',
            },
          ],
        },
      }),
    );
    const ukCourse: Partial<Course> = {
      title: 'Голос поруч',
      slug: `holos-${suffix}`,
      promise: 'Записати свою першу пісню',
      description: lexicalText('Будемо слухати й пробувати.'),
      episodes: [
        {
          number: 1,
          title: 'Початок',
          summary: 'Перші звуки',
          releaseDate: '2027-01-03T10:00:00Z',
          cover: image.id,
          body: lexicalText('Відкритий урок'),
          isFreePreview: true,
        },
      ],
      stats: [{ value: '4', label: 'зустрічі' }],
      audienceChecklist: [{ text: 'Хочу співати власним голосом' }],
      outcomes: [{ text: 'Запис, у якому впізнаю себе' }],
      tariffs: [
        {
          name: 'Поруч',
          style: 'paper',
          features: [{ text: 'Усі зустрічі', tooltip: 'Запис залишиться з вами', included: true }],
          prices: [
            { currency: 'RUB', amount: 100000, vipAmount: 90000 },
            { currency: 'UAH', amount: 50000, vipAmount: 45000 },
          ],
          seatsLeft: 4,
          seatsTotal: 8,
          status: 'available',
        },
      ],
    };
    ukCourse.episodes = ukCourse.episodes?.map((row, index) => ({
      ...row,
      id: course.episodes?.[index]?.id,
    }));
    ukCourse.stats = ukCourse.stats?.map((row, index) => ({
      ...row,
      id: course.stats?.[index]?.id,
    }));
    ukCourse.audienceChecklist = ukCourse.audienceChecklist?.map((row, index) => ({
      ...row,
      id: course.audienceChecklist?.[index]?.id,
    }));
    ukCourse.outcomes = ukCourse.outcomes?.map((row, index) => ({
      ...row,
      id: course.outcomes?.[index]?.id,
    }));
    ukCourse.tariffs = ukCourse.tariffs?.map((row, index) => ({
      ...row,
      id: course.tariffs?.[index]?.id,
      features: row.features?.map((feature, featureIndex) => ({
        ...feature,
        id: course.tariffs?.[index]?.features?.[featureIndex]?.id,
      })),
    }));
    await payload.update({
      collection: 'courses',
      id: course.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: ukCourse,
    });
    await payload.update({
      collection: 'courses',
      id: course.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const postBody = (locale: 'ru' | 'uk'): Post['body'] => {
      const ru = locale === 'ru';
      return {
        root: {
          type: 'root',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: [
            {
              type: 'heading',
              version: 1,
              tag: 'h2',
              children: [
                { type: 'text', version: 1, text: ru ? 'Тихий голос' : 'Тихий голос', format: 0 },
              ],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  version: 1,
                  text: ru ? 'История после репетиции.' : 'Історія після репетиції.',
                  format: 0,
                },
              ],
            },
            {
              type: 'block',
              version: 2,
              fields: {
                blockType: 'callout',
                title: ru ? 'На полях' : 'На берегах',
                text: ru ? 'Можно сделать паузу.' : 'Можна перепочити.',
              },
            },
            {
              type: 'block',
              version: 2,
              fields: {
                blockType: 'pullQuote',
                text: ru ? 'Тишина тоже звучит.' : 'Тиша теж звучить.',
                attribution: 'greywiese',
              },
            },
            { type: 'block', version: 2, fields: { blockType: 'gallery', images: [image.id] } },
            {
              type: 'block',
              version: 2,
              fields: {
                blockType: 'courseCTA',
                course: course.id,
                buttonLabel: ru ? 'Петь вместе' : 'Співати разом',
              },
            },
          ],
        },
      };
    };
    const post = remember(
      'posts',
      await payload.create({
        collection: 'posts',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: {
          title: 'Письмо из комнаты',
          slug: `letter-${suffix}`,
          _status: 'draft',
          body: postBody('ru'),
          excerpt: 'Песня начинается с паузы.',
          cover: image.id,
          category: category.id,
          author: author.id,
          pinned: true,
          tags: [{ text: 'голос' }],
        },
      }),
    );
    await payload.update({
      collection: 'posts',
      id: post.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: {
        title: 'Лист із кімнати',
        slug: `lyst-${suffix}`,
        body: postBody('uk'),
        excerpt: 'Пісня починається з тиші.',
        tags: [{ text: 'голос', id: post.tags?.[0]?.id }],
      },
    });
    await payload.update({
      collection: 'posts',
      id: post.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const event = remember(
      'events',
      await payload.create({
        collection: 'events',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: {
          title: 'Вечер рядом',
          slug: `evening-${suffix}`,
          _status: 'draft',
          description: lexicalText('Сыграем любимые песни.'),
          city: 'Учебный город',
          venue: 'Малая сцена',
          startsAt: '2027-03-20T17:00:00Z',
          timezone: 'Europe/Kyiv',
          ticketUrl: 'https://tickets.example.invalid/event',
          status: 'scheduled',
        },
      }),
    );
    await payload.update({
      collection: 'events',
      id: event.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: {
        title: 'Вечір поруч',
        slug: `vechir-${suffix}`,
        description: lexicalText('Зіграємо улюблені пісні.'),
        city: 'Навчальне місто',
        venue: 'Мала сцена',
      },
    });
    await payload.update({
      collection: 'events',
      id: event.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const news = remember(
      'news',
      await payload.create({
        collection: 'news',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: {
          title: 'Новая песня уже рядом',
          slug: `song-news-${suffix}`,
          _status: 'draft',
          body: lexicalText('Скоро поделимся записью.'),
        },
      }),
    );
    await payload.update({
      collection: 'news',
      id: news.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: {
        title: 'Нова пісня вже поруч',
        slug: `pisnia-news-${suffix}`,
        body: lexicalText('Невдовзі поділимося записом.'),
      },
    });
    await payload.update({
      collection: 'news',
      id: news.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const video = remember(
      'videos',
      await payload.create({
        collection: 'videos',
        overrideAccess: true,
        user: author,
        locale: 'ru',
        data: {
          title: 'Один дубль',
          slug: `take-${suffix}`,
          _status: 'draft',
          provider: 'youtube',
          externalId: 'dQw4w9WgXcQ',
          poster: image.id,
          description: 'Песня у окна.',
          chapters: [{ startsAt: 0, title: 'Начало' }],
        },
      }),
    );
    await payload.update({
      collection: 'videos',
      id: video.id,
      overrideAccess: true,
      user: author,
      locale: 'uk',
      data: {
        title: 'Один запис',
        slug: `zapys-${suffix}`,
        description: 'Пісня біля вікна.',
        chapters: [{ startsAt: 0, title: 'Початок', id: video.chapters?.[0]?.id }],
      },
    });
    await payload.update({
      collection: 'videos',
      id: video.id,
      overrideAccess: true,
      user: author,
      locale: 'ru',
      data: published,
    });
    const redirectRules = [
      `https://www.greywiese.blog/source-${suffix}.php?p=${post.id}`,
      `https://greywiese.blog/story-${suffix}`,
    ].flatMap((url) =>
      legacyRedirects(
        legacyItemSchema.parse({
          id: `redirect-${suffix}`,
          type: 'post',
          url,
          slug: `letter-${suffix}`,
          title: 'Письмо из комнаты',
          html: '',
        }),
      ),
    );
    for (const rule of redirectRules)
      remember(
        'redirects',
        await payload.create({
          collection: 'redirects',
          overrideAccess: true,
          user: author,
          data: { ...rule, locale: 'ru', status: 301 },
        }),
      );
    return {
      records,
      legacyPaths: redirectRules.map((rule) => rule.fromPath),
      artistCookie: (
        await issueSession(
          payload,
          author,
          false,
          new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin }),
        )
      ).cookie,
      postId: post.id,
      eventId: event.id,
      ru: {
        post: `letter-${suffix}`,
        course: `voice-${suffix}`,
        event: `evening-${suffix}`,
        news: `song-news-${suffix}`,
        video: `take-${suffix}`,
      },
      uk: {
        post: `lyst-${suffix}`,
        course: `holos-${suffix}`,
        event: `vechir-${suffix}`,
        news: `pisnia-news-${suffix}`,
        video: `zapys-${suffix}`,
      },
    };
  } catch (error) {
    await cleanup(payload, records);
    throw error;
  }
}
async function run() {
  const action = process.argv[2];
  const filename = process.argv[3];
  if (!filename || !['create', 'delete'].includes(action ?? ''))
    throw new Error('Expected fixture action and file.');
  const payload = await getPayloadClient();
  try {
    if (action === 'create') {
      const fixtures = await create(payload, process.argv[4] === 'visual');
      await writeFile(filename, JSON.stringify(fixtures), { mode: 0o600 });
    } else {
      const input: unknown = JSON.parse(await readFile(filename, 'utf8'));
      const value = z.object({ records: recordsSchema }).parse(input);
      await cleanup(payload, value.records);
    }
  } finally {
    await payload.destroy();
    getRedis().disconnect();
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))
  await run();
