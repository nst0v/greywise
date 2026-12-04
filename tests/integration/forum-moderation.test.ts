import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { deliverForumImage } from '@/modules/forum/image';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { runForumAction, uploadForumImage } from '@/modules/forum/mutations';
import { runForumRead } from '@/modules/forum/read';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';
import { acceptFixtureRules } from '../helpers/forum-trust';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const run = Date.now();
const users: User[] = [];
const actors: Headers[] = [];
const categories: number[] = [];
const threads: number[] = [];
const images: number[] = [];
let video = 0;
let source = 0;
let target = 0;
let parent = 0;
let child = 0;
function actor(index: number) {
  const headers = actors[index];
  if (!headers) throw new Error('Missing fixture');
  return headers;
}
function member(index: number) {
  const user = users[index];
  if (!user) throw new Error('Missing fixture');
  return user;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [index, role] of (['fan', 'moderator', 'artist'] as const).entries()) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: {
        ...userFactory('ru', (run + index) % 1_000_000_000, role),
        createdAt: new Date(Date.now() - 172800000).toISOString(),
      },
    });
    await acceptFixtureRules(payload, user.id);
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    actors.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  for (let index = 0; index < 3; index++) {
    const category = await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      data: {
        title: `Раздел проверки ${index}`,
        slug: `moderation-${run}-${index}`,
        singleLanguage: true,
        _status: 'published',
        isVipOnly: index === 2,
        isAdult: false,
      },
    });
    categories.push(category.id);
  }
  for (const [index, title] of ['Исходная тема', 'Общая тема', 'Закрытая тема'].entries()) {
    const thread = await payload.create({
      collection: 'threads',
      overrideAccess: true,
      data: {
        category: categories[index === 2 ? 2 : 0] ?? 0,
        author: member(0).id,
        title,
        body: forumLexicalBody(title),
        markdown: title,
        language: 'ru',
        status: 'visible',
        moderationApprovedAt: new Date().toISOString(),
      },
    });
    threads.push(thread.id);
  }
  source = threads[0] ?? 0;
  target = threads[1] ?? 0;
  for (const thread of [source, source, target]) {
    const post = await payload.create({
      collection: 'posts_forum',
      overrideAccess: true,
      data: {
        thread,
        author: member(0).id,
        body: forumLexicalBody('Сохраним разговор'),
        markdown: 'Сохраним разговор',
        depth: thread === source && parent ? 1 : 0,
        parent: thread === source && parent ? parent : undefined,
        status: 'visible',
      },
    });
    if (!parent) parent = post.id;
    else if (!child) child = post.id;
  }
}, 60000);
afterAll(async () => {
  try {
    if (!payload) return;
    const ids = users.map((user) => user.id);
    await payload.delete({
      collection: 'postRevisions',
      overrideAccess: true,
      where: { thread: { in: threads } },
    });
    for (const [collection, field] of [
      ['reactions', 'user'],
      ['threadSubscriptions', 'user'],
      ['moderationActions', 'moderator'],
      ['notifications', 'user'],
      ['reports', 'reporter'],
      ['authAuditLogs', 'user'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    await payload.delete({
      collection: 'posts_forum',
      overrideAccess: true,
      where: { thread: { in: threads } },
    });
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      where: { id: { in: threads } },
    });
    if (video) await payload.delete({ collection: 'videos', id: video, overrideAccess: true });
    for (const id of images)
      await payload.delete({ collection: 'privateMedia', id, overrideAccess: true });
    await payload.delete({
      collection: 'forumCategories',
      overrideAccess: true,
      where: { id: { in: categories } },
    });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  } finally {
    await payload?.destroy();
  }
}, 60000);
describe('forum moderation on PostgreSQL', () => {
  it('requires the domain service for staff message writes and immutable revision creation', async () => {
    for (const index of [1, 2]) {
      const user = member(index);
      for (const collection of ['threads', 'posts_forum'] as const) {
        const id = collection === 'threads' ? source : parent;
        await expect(
          payload.update({
            collection,
            id,
            user,
            overrideAccess: false,
            data: { body: forumLexicalBody('Чужое изменение') },
          }),
        ).rejects.toMatchObject({ status: 403 });
        await expect(
          payload.delete({ collection, id, user, overrideAccess: false }),
        ).rejects.toMatchObject({ status: 403 });
      }
      await expect(
        payload.create({
          collection: 'postRevisions',
          user,
          overrideAccess: false,
          data: { post: parent, body: forumLexicalBody('Поддельная история') },
        }),
      ).rejects.toMatchObject({ status: 403 });
    }
  });
  it('allows artist pinning but limits movement to moderators without lowering private gates', async () => {
    await expect(
      runForumAction(
        'moderate',
        { thread: source, action: 'title', title: 'Чужой заголовок' },
        actor(2),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await runForumAction('moderate', { thread: source, action: 'pin', active: true }, actor(2));
    expect(
      (await payload.findByID({ collection: 'threads', id: source, overrideAccess: true }))
        .isPinned,
    ).toBe(true);
    await expect(
      runForumAction(
        'moderate',
        { thread: threads[2], action: 'move', category: categories[0] },
        actor(1),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await runForumAction(
      'moderate',
      { thread: target, action: 'move', category: categories[1] },
      actor(1),
    );
    const oldCategory = await payload.findByID({
      collection: 'forumCategories',
      id: categories[0] ?? 0,
      overrideAccess: true,
    });
    const nextCategory = await payload.findByID({
      collection: 'forumCategories',
      id: categories[1] ?? 0,
      overrideAccess: true,
    });
    expect(oldCategory.postsCount).toBe(2);
    expect(nextCategory.postsCount).toBe(1);
  }, 30000);
  it('merges without losing nested replies or duplicating follows/reactions and preserves counters', async () => {
    for (const thread of [source, target]) {
      await runForumAction('follow', { thread, active: true }, actor(0));
      await runForumAction(
        'reaction',
        { collection: 'threads', id: thread, type: 'heart', active: true },
        actor(0),
      );
    }
    await runForumAction('moderate', { thread: source, action: 'merge', target }, actor(1));
    const merged = await payload.findByID({
      collection: 'threads',
      id: target,
      overrideAccess: true,
    });
    expect(merged.repliesCount).toBe(4);
    expect(merged.reactionsCount).toBe(1);
    expect(
      (await payload.findByID({ collection: 'threads', id: source, overrideAccess: true }))
        .deletedAt,
    ).toBeTruthy();
    expect(
      (await payload.findByID({ collection: 'posts_forum', id: child, overrideAccess: true }))
        .parent,
    ).toMatchObject({ id: parent });
    expect(
      (
        await payload.findByID({
          collection: 'posts_forum',
          id: child,
          overrideAccess: true,
          depth: 0,
        })
      ).thread,
    ).toBe(target);
    expect(
      (
        await payload.count({
          collection: 'threadSubscriptions',
          overrideAccess: true,
          where: { and: [{ user: { equals: member(0).id } }, { thread: { equals: target } }] },
        })
      ).totalDocs,
    ).toBe(1);
    expect(
      (
        await payload.findByID({
          collection: 'forumCategories',
          id: categories[0] ?? 0,
          overrideAccess: true,
        })
      ).postsCount,
    ).toBe(0);
    expect(
      (
        await payload.findByID({
          collection: 'forumCategories',
          id: categories[1] ?? 0,
          overrideAccess: true,
        })
      ).postsCount,
    ).toBe(4);
  }, 30000);
  it('accepts duplicate report retries once and restricts who-reacted details to moderators', async () => {
    await runForumAction('report', { collection: 'threads', id: target, reason: 'spam' }, actor(0));
    await runForumAction('report', { collection: 'threads', id: target, reason: 'spam' }, actor(0));
    expect(
      (
        await payload.count({
          collection: 'reports',
          overrideAccess: true,
          where: {
            and: [{ reporter: { equals: member(0).id } }, { targetId: { equals: target } }],
          },
        })
      ).totalDocs,
    ).toBe(1);
    await expect(
      runForumRead('reactors', { collection: 'threads', id: target }, actor(0)),
    ).rejects.toMatchObject({ status: 403 });
    const response = await runForumRead(
      'reactors',
      { collection: 'threads', id: target },
      actor(1),
    );
    expect(response).toMatchObject({ items: [{ id: member(0).id, nickname: member(0).nickname }] });
  }, 30000);
  it('keeps uploaded images private until attached publicly, signs delivery, and honors linked-content gates', async () => {
    const png = await sharp({
      create: { width: 20, height: 10, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const upload = async (headers = actor(0)) => {
      const form = new FormData();
      form.set('image', new File([new Uint8Array(png)], 'picture.png', { type: 'image/png' }));
      const result = await uploadForumImage(form, headers);
      images.push(result.id);
      return result;
    };
    const first = await upload();
    const request = (url: string, headers = new Headers()) =>
      new Request(new URL(url, env.NEXT_PUBLIC_SITE_URL), { headers });
    const own = await deliverForumImage(request(first.url, actor(0)), String(first.id));
    expect(own.status).toBe(200);
    expect(own.headers.get('cache-control')).toContain('no-store');
    await own.arrayBuffer();
    expect((await deliverForumImage(request(first.url), String(first.id))).status).toBe(404);
    expect(
      (
        await deliverForumImage(
          request(first.url.replace('signature=', 'signature=x'), actor(0)),
          String(first.id),
        )
      ).status,
    ).toBe(404);
    await expect(
      runForumAction(
        'createThread',
        {
          category: categories[0],
          title: 'Чужое фото',
          body: 'Пробуем прикрепить',
          language: 'ru',
          images: [first.id],
        },
        actor(2),
      ),
    ).rejects.toMatchObject({ status: 400 });
    const result = await runForumAction(
      'createThread',
      {
        category: categories[0],
        title: 'Мой кадр',
        body: 'Принесла фото',
        language: 'ru',
        images: [first.id],
      },
      actor(0),
    );
    if (!result.id) throw new Error('Missing fixture');
    threads.push(result.id);
    await payload.update({
      collection: 'threads',
      id: result.id,
      overrideAccess: true,
      data: { status: 'visible', moderationApprovedAt: new Date().toISOString() },
    });
    const publicImage = await deliverForumImage(request(first.url), String(first.id));
    expect(publicImage.status).toBe(200);
    await publicImage.arrayBuffer();
    await runForumAction('edit', { thread: result.id, body: 'Убрала фото', images: [] }, actor(0));
    expect((await deliverForumImage(request(first.url), String(first.id))).status).toBe(404);
    await runForumAction(
      'edit',
      { thread: result.id, body: 'Вернула свой кадр', images: [first.id] },
      actor(0),
    );
    await payload.update({
      collection: 'threads',
      id: result.id,
      overrideAccess: true,
      data: { status: 'visible', moderationApprovedAt: new Date().toISOString() },
    });
    const restored = await deliverForumImage(request(first.url), String(first.id));
    expect(restored.status).toBe(200);
    await restored.arrayBuffer();
    const foreign = await upload(actor(2));
    await expect(
      runForumAction(
        'edit',
        { thread: result.id, body: 'Чужой кадр', images: [foreign.id] },
        actor(0),
      ),
    ).rejects.toMatchObject({ status: 400 });
    await runForumAction('delete', { thread: result.id }, actor(0));
    expect((await deliverForumImage(request(first.url), String(first.id))).status).toBe(404);
    const second = await upload();
    const sourceVideo = await payload.create({
      collection: 'videos',
      overrideAccess: true,
      user: member(2),
      data: {
        title: `Клип для клуба ${run}`,
        slug: `moderation-vip-video-${run}`,
        provider: 'youtube',
        externalId: 'aqz-KE-bpKQ',
        minLevel: 1,
        singleLanguage: true,
        _status: 'published',
      },
    });
    video = sourceVideo.id;
    const linked = (
      await payload.find({
        collection: 'threads',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          and: [{ linkedCollection: { equals: 'videos' } }, { linkedId: { equals: video } }],
        },
      })
    ).docs[0];
    if (!linked) throw new Error('Missing linked fixture');
    threads.push(linked.id);
    await payload.update({
      collection: 'threads',
      id: linked.id,
      overrideAccess: true,
      data: { images: [second.id] },
    });
    expect((await deliverForumImage(request(second.url), String(second.id))).status).toBe(404);
  }, 30000);
  it('locks replies, records warnings, and mutes posts while retaining follow control', async () => {
    await runForumAction('moderate', { thread: target, action: 'lock', active: true }, actor(1));
    await expect(
      runForumAction('reply', { thread: target, body: 'В закрытую тему' }, actor(2)),
    ).rejects.toMatchObject({ status: 403 });
    await runForumAction('moderate', { thread: target, action: 'lock', active: false }, actor(1));
    await runForumAction('warn', { user: member(0).id, reason: 'Пожалуйста, без спама' }, actor(1));
    await runForumAction(
      'mute',
      { user: member(0).id, reason: 'Пауза в разговоре', minutes: 5 },
      actor(1),
    );
    await expect(
      runForumAction('reply', { thread: target, body: 'Сообщение во время ограничения' }, actor(0)),
    ).rejects.toMatchObject({ status: 403 });
    await runForumAction('follow', { thread: target, active: false }, actor(0));
    expect(
      (
        await payload.count({
          collection: 'moderationActions',
          overrideAccess: true,
          where: { targetUser: { equals: member(0).id } },
        })
      ).totalDocs,
    ).toBe(2);
  }, 30000);
});
