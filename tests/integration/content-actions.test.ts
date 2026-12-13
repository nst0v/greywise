import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getDiscussion, plainBody } from '@/modules/content-actions/discussion';
import { handleContentPost } from '@/modules/content-actions/http';
import { readPostComments } from '@/modules/content-actions/post-comments';
import { runContentAction } from '@/modules/content-actions/service';
import { postHearts } from '@/modules/content-actions/state';
import { forumContext, runForumRead } from '@/modules/forum/read';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';
import { acceptFixtureRules, createTrustedForumHistory } from '../helpers/forum-trust';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
const run = Date.now();
const created: { collection: CollectionSlug; id: number }[] = [];
const users: User[] = [];
const headers: Headers[] = [];
let postId = 0;
let firstCommentPost = 0;
let privatePost = 0;
let video = 0;
let lockedVideo = 0;
let event = 0;
let photo = 0;
let lockedPhoto = 0;
let parentLockedPhoto = 0;
let course = 0;
let subscription = 0;
let thread = 0;
let paidThread = 0;
let newClipsCategory = false;
const published = {
  _status: 'published' as const,
  publishedAt: '2026-01-01T10:00:00Z',
  singleLanguage: true,
};
function keep<T extends { id: number }>(collection: CollectionSlug, doc: T): T {
  created.push({ collection, id: doc.id });
  return doc;
}
function actor(index: number): Headers {
  const result = headers[index];
  if (!result) throw new Error('Missing fixture identity');
  return result;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  newClipsCategory =
    (
      await payload.count({
        collection: 'forumCategories',
        overrideAccess: true,
        where: { slug: { equals: 'clips' } },
      })
    ).totalDocs === 0;
  for (const index of [0, 1, 2, 3])
    users.push(
      keep(
        'users',
        await payload.create({
          collection: 'users',
          overrideAccess: true,
          disableVerificationEmail: true,
          context: { skipPasswordBreachCheck: true },
          data: userFactory('ru', (run + index) % 1_000_000_000),
        }),
      ),
    );
  for (const user of users) await acceptFixtureRules(payload, user.id);
  keep('forumCategories', {
    id: await createTrustedForumHistory(
      payload,
      users.slice(0, 3).map((user) => user.id),
      `content-${run}`,
    ),
  });
  const vip = users[2];
  if (!vip) throw new Error('Missing VIP fixture');
  const plan = keep(
    'plans',
    await payload.create({
      collection: 'plans',
      overrideAccess: true,
      data: {
        code: `actions-${run}`,
        name: 'План для проверки',
        level: 2,
        isActive: true,
        prices: [{ currency: 'RUB', interval: 'month', amount: 10000 }],
      },
    }),
  );
  subscription = keep(
    'subscriptions',
    await payload.create({
      collection: 'subscriptions',
      overrideAccess: true,
      data: {
        user: vip.id,
        plan: plan.id,
        status: 'active',
        provider: 'fake',
        interval: 'month',
        currency: 'RUB',
        amount: 10000,
        currentPeriodStart: new Date(Date.now() - 3_600_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 3_600_000).toISOString(),
      },
    }),
  ).id;
  for (const user of users) {
    const session = await issueSession(payload, user, false, new Headers());
    headers.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  async function examplePost(level: number, slug = String(level)) {
    if (!users[0]) throw new Error('Missing author');
    return keep(
      'posts',
      await payload.create({
        collection: 'posts',
        overrideAccess: true,
        context: { forumLinkSync: true },
        data: {
          ...published,
          slug: 'actions-post-' + run + '-' + slug,
          title: 'Проверка комментариев',
          body: plainBody('Текст записи'),
          author: users[0].id,
          minLevel: level,
        },
      }),
    ).id;
  }
  postId = await examplePost(0);
  firstCommentPost = await examplePost(0, 'first-comment');
  privatePost = await examplePost(2);
  video = keep(
    'videos',
    await payload.create({
      collection: 'videos',
      overrideAccess: true,
      data: {
        ...published,
        title: 'Клип для проверки',
        slug: `actions-video-${run}`,
        provider: 'youtube',
        externalId: 'aqz-KE-bpKQ',
      },
    }),
  ).id;
  lockedVideo = keep(
    'videos',
    await payload.create({
      collection: 'videos',
      overrideAccess: true,
      data: {
        ...published,
        title: 'Закрытый клип',
        slug: `actions-vip-${run}`,
        provider: 'youtube',
        externalId: 'aqz-KE-bpKQ',
        minLevel: 2,
      },
    }),
  ).id;
  event = keep(
    'events',
    await payload.create({
      collection: 'events',
      overrideAccess: true,
      data: {
        ...published,
        title: 'Вечер проверки',
        slug: `actions-event-${run}`,
        city: 'Город из примера',
        venue: 'Учебная сцена',
        startsAt: '2027-03-20T17:00:00Z',
        timezone: 'Europe/Kyiv',
        status: 'scheduled',
      },
    }),
  ).id;
  course = keep(
    'courses',
    await payload.create({
      collection: 'courses',
      overrideAccess: true,
      data: {
        ...published,
        title: 'Курс для проверки',
        slug: `actions-course-${run}`,
        status: 'comingSoon',
      },
    }),
  ).id;
  const data = await sharp({
    create: { width: 16, height: 16, channels: 3, background: '#ffffff' },
  })
    .png()
    .toBuffer();
  const media = keep(
    'media',
    await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Учебный кадр' },
      file: { data, name: `actions-${run}.png`, mimetype: 'image/png', size: data.length },
    }),
  );
  const privateMedia = keep(
    'privateMedia',
    await payload.create({
      collection: 'privateMedia',
      overrideAccess: true,
      data: { alt: 'Закрытый учебный кадр' },
      file: { data, name: `actions-private-${run}.png`, mimetype: 'image/png', size: data.length },
    }),
  );
  const album = keep(
    'galleryAlbums',
    await payload.create({
      collection: 'galleryAlbums',
      overrideAccess: true,
      data: { ...published, title: 'Кадры проверки', slug: `actions-album-${run}` },
    }),
  );
  const privateAlbum = keep(
    'galleryAlbums',
    await payload.create({
      collection: 'galleryAlbums',
      overrideAccess: true,
      data: {
        ...published,
        title: 'Закрытые кадры',
        slug: `actions-private-album-${run}`,
        minLevel: 2,
      },
    }),
  );
  photo = keep(
    'galleryItems',
    await payload.create({
      collection: 'galleryItems',
      overrideAccess: true,
      data: {
        ...published,
        album: album.id,
        photo: { relationTo: 'media', value: media.id },
        caption: 'Открытый кадр',
      },
    }),
  ).id;
  lockedPhoto = keep(
    'galleryItems',
    await payload.create({
      collection: 'galleryItems',
      overrideAccess: true,
      data: {
        ...published,
        album: album.id,
        photo: { relationTo: 'privateMedia', value: privateMedia.id },
        caption: 'Только для подписки',
        minLevel: 2,
      },
    }),
  ).id;
  parentLockedPhoto = keep(
    'galleryItems',
    await payload.create({
      collection: 'galleryItems',
      overrideAccess: true,
      data: {
        ...published,
        album: privateAlbum.id,
        photo: { relationTo: 'privateMedia', value: privateMedia.id },
        caption: 'В закрытом альбоме',
      },
    }),
  ).id;
}, 60_000);

afterAll(async () => {
  try {
    if (payload) {
      const ids = users.map((user) => user.id);
      await payload.delete({
        collection: 'posts_forum',
        overrideAccess: true,
        where: { author: { in: ids } },
      });
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        where: {
          or: [
            {
              and: [
                { linkedCollection: { equals: 'videos' } },
                { linkedId: { in: [video, lockedVideo] } },
              ],
            },
            { author: { in: ids } },
          ],
        },
      });
      for (const collection of ['reactions', 'favorites', 'eventAttendance'] as const)
        await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
      await payload.delete({
        collection: 'courseWaitlist',
        overrideAccess: true,
        where: { course: { equals: course } },
      });
      await payload.delete({
        collection: 'authAuditLogs',
        overrideAccess: true,
        where: { user: { in: ids } },
      });
      if (newClipsCategory)
        await payload.delete({
          collection: 'forumCategories',
          overrideAccess: true,
          where: { slug: { equals: 'clips' } },
        });
      for (const record of [...created].reverse())
        await payload.delete({ ...record, overrideAccess: true });
    }
  } finally {
    await payload?.destroy();
  }
}, 60_000);

describe('authorized content interactions on PostgreSQL', () => {
  it('counts hearts by post and keeps an explicit like idempotent', async () => {
    const fields = { collection: 'posts', id: postId, active: true };
    await expect(runContentAction('reaction', fields, new Headers())).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      runContentAction('reaction', { ...fields, id: privatePost }, actor(0)),
    ).rejects.toMatchObject({ status: 404 });
    expect(await postHearts(payload.db.drizzle, postId)).toEqual({ active: false, count: 0 });
    const results = await Promise.all(
      [0, 0].map((i) => runContentAction('reaction', fields, actor(i))),
    );
    for (const result of results) expect(result).toMatchObject({ active: true, count: 1 });
    await runContentAction('reaction', { ...fields, type: 'fire' }, actor(1));
    expect(await postHearts(payload.db.drizzle, postId, users[1]?.id)).toEqual({
      active: false,
      count: 1,
    });
    expect(
      await runContentAction('reaction', { ...fields, active: false }, actor(0)),
    ).toMatchObject({ active: false, count: 0 });
  });

  it('publishes the first blog comment without granting trust and still enforces account limits', async () => {
    const newcomer = users[3];
    if (!newcomer) throw new Error('Missing new commenter');
    const body = 'Вот такой журавлик https://example.invalid/crane';
    const input = { collection: 'posts', id: firstCommentPost, body };
    const send = () => runContentAction('comment', input, actor(3));
    const read = () => runForumRead('comments', { id: firstCommentPost }, new Headers());

    expect((await send()).pending).toBeFalsy();
    expect(await read()).toMatchObject({ total: 1, items: [{ body }] });
    const stored = await payload.find({
      collection: 'posts_forum',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { author: { equals: newcomer.id } },
    });
    expect(stored.docs[0]).toMatchObject({
      status: 'visible',
      moderationApprovedAt: null,
      moderationFingerprint: null,
    });

    await payload.update({
      collection: 'users',
      id: newcomer.id,
      overrideAccess: true,
      data: { shadowBannedAt: new Date().toISOString() },
    });
    await expect(send()).resolves.toMatchObject({ pending: true });
    expect(await read()).toMatchObject({ total: 1 });
    await expect(send()).rejects.toMatchObject({ status: 429 });
  });

  it('joins the same post discussion, filters private data and paginates visible comments', async () => {
    const input = { collection: 'posts', id: postId, body: 'Какая птица появилась на окне?' };
    const guest = new Headers();
    await expect(runContentAction('comment', input, guest)).rejects.toMatchObject({ status: 401 });
    await expect(
      runContentAction('comment', { ...input, body: '   ' }, actor(0)),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      runContentAction('comment', { ...input, id: privatePost }, actor(1)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(runForumRead('comments', { id: privatePost }, guest)).rejects.toMatchObject({
      status: 404,
    });
    expect(await runForumRead('comments', { id: postId }, guest)).toMatchObject({
      total: 0,
      items: [],
    });
    await Promise.all([
      runContentAction('comment', input, actor(0)),
      runContentAction('comment', { ...input, body: 'Это бумажный журавлик.' }, actor(1)),
    ]);
    const { req } = await forumContext(guest);
    const first = await readPostComments(payload, req, { id: postId, locale: 'ru' }, 1);
    expect(first.total).toBe(2);
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).not.toHaveProperty('email');
    expect(first.items[0]).not.toHaveProperty('author');
    if (!first.nextCursor) throw new Error('Missing next page');
    const page = await readPostComments(
      payload,
      req,
      { id: postId, locale: 'ru', cursor: first.nextCursor },
      1,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).not.toBe(first.items[0]?.id);
    expect(page.nextCursor).toBeNull();
    await expect(
      runForumRead('comments', { id: postId, cursor: 'invalid' }, guest),
    ).rejects.toMatchObject({ status: 400 });
    const linked = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      limit: 2,
      where: { linkedCollection: { equals: 'posts' }, linkedId: { equals: postId } },
    });
    const thread = linked.docs[0];
    if (!thread || !first.items[0]) throw new Error('Missing post discussion');
    expect(linked.totalDocs).toBe(1);
    await payload.update({
      collection: 'posts_forum',
      id: first.items[0].id,
      overrideAccess: true,
      data: { status: 'hidden' },
    });
    await payload.update({
      collection: 'threads',
      id: thread.id,
      overrideAccess: true,
      data: { isLocked: true },
    });
    expect(await runForumRead('comments', { id: postId }, guest)).toMatchObject({
      total: 1,
      locked: true,
      items: page.items,
    });
    await expect(runContentAction('comment', input, actor(1))).rejects.toMatchObject({
      status: 403,
    });
  });

  it('updates attendance atomically and makes explicit retries idempotent', async () => {
    const input = { collection: 'events', id: event, active: true };
    await Promise.all([
      runContentAction('attendance', input, actor(0)),
      runContentAction('attendance', input, actor(0)),
      runContentAction('attendance', input, actor(1)),
    ]);
    expect(
      (await payload.findByID({ collection: 'events', id: event, overrideAccess: true }))
        .goingCount,
    ).toBe(2);
    expect(
      (
        await payload.count({
          collection: 'eventAttendance',
          overrideAccess: true,
          where: { event: { equals: event } },
        })
      ).totalDocs,
    ).toBe(2);
    expect(
      await runContentAction('attendance', { ...input, active: false }, actor(0)),
    ).toMatchObject({ ok: true, active: false, count: 1 });
    expect(
      (await payload.findByID({ collection: 'events', id: event, overrideAccess: true }))
        .goingCount,
    ).toBe(1);
  });

  it('favorites public/entitled photos, enforces parent album access and never takes an owner from input', async () => {
    await Promise.all([
      runContentAction(
        'favorite',
        { collection: 'galleryItems', id: photo, active: true },
        actor(0),
      ),
      runContentAction(
        'favorite',
        { collection: 'galleryItems', id: photo, active: true },
        actor(0),
      ),
    ]);
    expect(
      (
        await payload.count({
          collection: 'favorites',
          overrideAccess: true,
          where: { targetId: { equals: photo } },
        })
      ).totalDocs,
    ).toBe(1);
    await expect(
      runContentAction('favorite', { collection: 'galleryItems', id: lockedPhoto }, actor(0)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      runContentAction('favorite', { collection: 'galleryItems', id: parentLockedPhoto }, actor(0)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      runContentAction('favorite', { collection: 'galleryItems', id: photo }, new Headers()),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      runContentAction(
        'favorite',
        { collection: 'galleryItems', id: photo, user: users[1]?.id },
        actor(0),
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await runContentAction(
        'favorite',
        { collection: 'galleryItems', id: lockedPhoto, active: true },
        actor(2),
      ),
    ).toMatchObject({ ok: true, active: true });
  });

  it('refuses making an album private while any original remains public', async () => {
    const item = await payload.findByID({
      collection: 'galleryItems',
      id: photo,
      overrideAccess: true,
      depth: 0,
    });
    const albumId = typeof item.album === 'number' ? item.album : item.album.id;
    await expect(
      payload.update({
        collection: 'galleryAlbums',
        id: albumId,
        overrideAccess: true,
        data: { minLevel: 2 },
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      (await payload.findByID({ collection: 'galleryAlbums', id: albumId, overrideAccess: true }))
        .minLevel,
    ).toBe(0);
    await expect(
      payload.update({
        collection: 'galleryItems',
        id: photo,
        overrideAccess: true,
        data: { minLevel: 2 },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('creates exactly one linked discussion under concurrent requests and counts replies/reactions', async () => {
    const input = { collection: 'videos', id: video };
    const [one, two] = await Promise.all([
      runContentAction('discuss', input, actor(0)),
      runContentAction('discuss', input, actor(1)),
    ]);
    expect(one.url).toBe(two.url);
    const match = /\/t\/(\d+)-/u.exec(one.url ?? '');
    thread = Number(match?.[1]);
    expect(thread).toBeGreaterThan(0);
    expect(
      (
        await payload.count({
          collection: 'threads',
          overrideAccess: true,
          where: {
            and: [{ linkedCollection: { equals: 'videos' } }, { linkedId: { equals: video } }],
          },
        })
      ).totalDocs,
    ).toBe(1);
    await Promise.all([
      runContentAction(
        'comment',
        { collection: 'threads', id: thread, body: 'Сохранил этот момент' },
        actor(0),
      ),
      runContentAction(
        'comment',
        { collection: 'threads', id: thread, body: 'Повертаюся до цієї пісні' },
        actor(1),
      ),
    ]);
    await runContentAction(
      'reaction',
      { collection: 'threads', id: thread, active: true },
      actor(0),
    );
    await runContentAction(
      'reaction',
      { collection: 'threads', id: thread, active: true },
      actor(0),
    );
    expect(
      await payload.findByID({ collection: 'threads', id: thread, overrideAccess: true, depth: 0 }),
    ).toMatchObject({ repliesCount: 2, reactionsCount: 1 });
    expect((await getDiscussion(thread, 'ru', new Headers())).replies).toHaveLength(2);
    await runContentAction(
      'reaction',
      { collection: 'threads', id: thread, active: false },
      actor(0),
    );
    expect(
      (await payload.findByID({ collection: 'threads', id: thread, overrideAccess: true }))
        .reactionsCount,
    ).toBe(0);
  }, 30_000);

  it('rejects locked replies, unpublished sources and disabled source features', async () => {
    await payload.update({
      collection: 'threads',
      id: thread,
      overrideAccess: true,
      data: { isLocked: true },
    });
    await expect(
      runContentAction('comment', { collection: 'threads', id: thread, body: 'Попытка' }, actor(0)),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      (await payload.findByID({ collection: 'threads', id: thread, overrideAccess: true }))
        .repliesCount,
    ).toBe(2);
    await payload.update({
      collection: 'threads',
      id: thread,
      overrideAccess: true,
      data: { isLocked: false },
    });
    Reflect.set(features, 'watch', false);
    try {
      await expect(getDiscussion(thread, 'ru', actor(0))).rejects.toMatchObject({ status: 404 });
    } finally {
      features.watch = true;
    }
    await payload.update({
      collection: 'videos',
      id: video,
      overrideAccess: true,
      data: { _status: 'draft' },
    });
    await expect(getDiscussion(thread, 'ru', actor(0))).rejects.toMatchObject({ status: 404 });
    await expect(
      runContentAction('discuss', { collection: 'videos', id: video }, actor(0)),
    ).rejects.toMatchObject({ status: 404 });
    await payload.update({
      collection: 'videos',
      id: video,
      overrideAccess: true,
      data: { _status: 'published' },
    });
  });

  it('checks active entitlement for linked paid discussions and immediately honors expiry', async () => {
    await expect(
      runContentAction('discuss', { collection: 'videos', id: lockedVideo }, actor(0)),
    ).rejects.toMatchObject({ status: 404 });
    const paid = await runContentAction(
      'discuss',
      { collection: 'videos', id: lockedVideo },
      actor(2),
    );
    paidThread = Number(/\/t\/(\d+)-/u.exec(paid.url ?? '')?.[1]);
    expect((await getDiscussion(paidThread, 'ru', actor(2))).id).toBe(paidThread);
    await expect(getDiscussion(paidThread, 'ru', new Headers())).rejects.toMatchObject({
      status: 404,
    });
    await expect(getDiscussion(paidThread, 'ru', actor(0))).rejects.toMatchObject({ status: 404 });
    await payload.update({
      collection: 'subscriptions',
      id: subscription,
      overrideAccess: true,
      data: { status: 'expired' },
    });
    await expect(
      runContentAction(
        'comment',
        { collection: 'threads', id: paidThread, body: 'После окончания подписки' },
        actor(2),
      ),
    ).rejects.toMatchObject({ status: 404 });
    await expect(getDiscussion(paidThread, 'ru', actor(2))).rejects.toMatchObject({ status: 404 });
  });

  it('allows a guest waitlist once while keeping identities private and validates request boundaries', async () => {
    const input = { collection: 'courses', id: course, email: `wait-${run}@greywiese.invalid` };
    expect(await runContentAction('waitlist', input, new Headers())).toMatchObject({ ok: true });
    await Promise.all([
      runContentAction('waitlist', input, new Headers()),
      runContentAction('waitlist', input, new Headers()),
    ]);
    expect(
      (
        await payload.count({
          collection: 'courseWaitlist',
          overrideAccess: true,
          where: { course: { equals: course } },
        })
      ).totalDocs,
    ).toBe(1);
    await expect(
      payload.find({ collection: 'courseWaitlist', overrideAccess: false, user: users[0] }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      runContentAction('comment', { collection: 'threads', id: thread, body: ' ' }, actor(0)),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      runContentAction('waitlist', { ...input, email: 'invalid' }, new Headers()),
    ).rejects.toMatchObject({ status: 400 });
    const response = await handleContentPost(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/content/favorite`, {
        method: 'POST',
        headers: { origin: 'https://foreign.invalid', 'content-type': 'application/json' },
        body: JSON.stringify({ collection: 'galleryItems', id: photo }),
      }),
      'favorite',
    );
    expect(response.status).toBe(403);
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
});
