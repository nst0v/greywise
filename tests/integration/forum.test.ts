import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { readThread } from '@/modules/forum/detail';
import { handleForumGet, handleForumPost } from '@/modules/forum/http';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { runForumAction } from '@/modules/forum/mutations';
import { listThreads } from '@/modules/forum/queries';
import { searchForum } from '@/modules/forum/search';
import { averageReviewMinutes } from '@/modules/moderation/review-time';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';
import { acceptFixtureRules, createTrustedForumHistory } from '../helpers/forum-trust';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload, PayloadRequest } from 'payload';

let payload: Payload;
const run = Date.now();
const created: { collection: CollectionSlug; id: number }[] = [];
const users: User[] = [];
const headers: Headers[] = [];
let category = 0;
let historyCategory = 0;
let thread = 0;
let parent = 0;
let guest: PayloadRequest;
let video = 0;
function keep<T extends { id: number }>(collection: CollectionSlug, doc: T): T {
  created.push({ collection, id: doc.id });
  return doc;
}
function actor(index: number): Headers {
  const value = headers[index];
  if (!value) throw new Error('Missing fixture');
  return value;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [index, role] of (['fan', 'fan', 'artist'] as const).entries()) {
    const user = keep(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory(index === 1 ? 'uk' : 'ru', (run + index) % 1_000_000_000, role),
          createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        },
      }),
    );
    await acceptFixtureRules(payload, user.id);
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    headers.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  historyCategory = await createTrustedForumHistory(
    payload,
    users.map((user) => user.id),
    String(run),
  );
  guest = await createLocalReq({}, payload);
  category = keep(
    'forumCategories',
    await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Разговоры для проверки',
        slug: `forum-${run}`,
        _status: 'draft',
        isVipOnly: false,
        isAdult: false,
      },
    }),
  ).id;
  // Search can only find topics in categories published in the requested locale.
  await payload.update({
    collection: 'forumCategories',
    id: category,
    overrideAccess: true,
    locale: 'uk',
    data: { title: 'Тестові розмови', slug: `forum-${run}`, _status: 'draft' },
  });
  await payload.update({
    collection: 'forumCategories',
    id: category,
    overrideAccess: true,
    locale: 'ru',
    data: { _status: 'published' },
  });
  const first = await runForumAction(
    'createThread',
    { category, title: `Форум ${run.toString(36)}`, body: 'Слушаем песни вместе', language: 'ru' },
    actor(0),
  );
  thread = first.id ?? 0;
  if (!thread) throw new Error('Missing fixture thread');
  keep('threads', { id: thread });
  video = keep(
    'videos',
    await payload.create({
      collection: 'videos',
      overrideAccess: true,
      user: users[2],
      data: {
        title: `Клип ${run}`,
        slug: `forum-video-${run}`,
        provider: 'youtube',
        externalId: 'aqz-KE-bpKQ',
        singleLanguage: true,
        _status: 'published',
      },
    }),
  ).id;
}, 60000);
afterAll(async () => {
  try {
    if (payload) {
      const ids = users.map((user) => user.id);
      await payload.delete({
        collection: 'postRevisions',
        overrideAccess: true,
        where: { or: [{ thread: { equals: thread } }, { 'post.author': { in: ids } }] },
      });
      for (const collection of [
        'mentions',
        'reactions',
        'threadSubscriptions',
        'reports',
        'notifications',
        'authAuditLogs',
      ] as const) {
        const field = (
          {
            mentions: 'mentionedUser',
            reactions: 'user',
            threadSubscriptions: 'user',
            reports: 'reporter',
            notifications: 'user',
            authAuditLogs: 'user',
          } as const
        )[collection];
        await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
      }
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
            { author: { in: ids } },
            { and: [{ linkedCollection: { equals: 'videos' } }, { linkedId: { equals: video } }] },
          ],
        },
      });
      if (historyCategory)
        await payload.delete({
          collection: 'forumCategories',
          id: historyCategory,
          overrideAccess: true,
        });
      for (const row of [...created].reverse()) {
        if (row.collection === 'threads') continue;
        await payload.delete({ ...row, overrideAccess: true });
      }
    }
  } finally {
    await payload?.destroy();
  }
}, 60000);

describe('forum on PostgreSQL with three identities', () => {
  it('creates nested replies, follows and toggles reactions with explicit retry safety', async () => {
    await runForumAction('follow', { thread, active: true }, actor(0));
    const reply = await runForumAction(
      'reply',
      { thread, body: `Дякую @${users[0]?.nickname}, ця музика поруч`, locale: 'uk' },
      actor(1),
    );
    parent = reply.id ?? 0;
    const child = await runForumAction(
      'reply',
      { thread, parent, body: 'Обнимаю в ответ' },
      actor(0),
    );
    expect(child.id).toBeGreaterThan(0);
    await Promise.all(
      [0, 1].map(() =>
        runForumAction(
          'reaction',
          { collection: 'posts_forum', id: parent, type: 'heart', active: true },
          actor(2),
        ),
      ),
    );
    const page = await readThread(payload, guest, { id: thread, locale: 'ru', sort: 'oldest' });
    expect(page.thread.repliesCount).toBe(2);
    expect(page.posts.find((post) => post.id === child.id)).toMatchObject({ parent, depth: 1 });
    expect(page.posts.find((post) => post.id === parent)?.reactions.heart.count).toBe(1);
    const mine = await createLocalReq({ user: users[0] }, payload);
    expect(
      (await listThreads(payload, mine, { locale: 'ru', filter: 'followed' })).items.some(
        (item) => item.id === thread,
      ),
    ).toBe(true);
    expect(
      (
        await handleForumGet(
          new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/forum/mentions?q=${users[0]?.nickname}`, {
            headers: actor(1),
          }),
          'mentions',
        )
      ).status,
    ).toBe(200);
  }, 30000);
  it('edits with revisions, rejects another author and retains deleted reply placeholders', async () => {
    await expect(
      runForumAction('edit', { post: parent, body: 'Чужое изменение' }, actor(0)),
    ).rejects.toMatchObject({ status: 403 });
    await runForumAction(
      'edit',
      { post: parent, body: 'Змінила думку, пісня тепер ще ближча' },
      actor(1),
    );
    expect(
      (
        await payload.count({
          collection: 'postRevisions',
          overrideAccess: true,
          where: { post: { equals: parent } },
        })
      ).totalDocs,
    ).toBe(1);
    await runForumAction('delete', { post: parent }, actor(1));
    const page = await readThread(payload, guest, { id: thread, locale: 'ru', sort: 'oldest' });
    expect(page.posts.find((post) => post.id === parent)).toMatchObject({ body: '', html: '' });
    expect(page.posts.find((post) => post.parent === parent)).toBeDefined();
  }, 30000);
  it('returns Russian and Ukrainian matches including inflected Russian words', async () => {
    for (const [language, title] of [
      ['ru', `Созвездие ${run.toString(36)}`],
      ['uk', `Сузір’я ${run.toString(36)}`],
    ] as const) {
      const result = await runForumAction(
        'createThread',
        {
          category,
          title,
          body: language === 'ru' ? 'Говорим о созвездиях' : 'Дивлюся на сузір’я',
          language,
        },
        actor(2),
      );
      if (result.id) keep('threads', { id: result.id });
    }
    expect(
      (await searchForum(payload, guest, { q: 'созвездия', locale: 'uk' })).items.some(
        (item) => item.language === 'ru',
      ),
    ).toBe(true);
    expect(
      (await searchForum(payload, guest, { q: 'сузір', locale: 'ru' })).items.some(
        (item) => item.language === 'uk',
      ),
    ).toBe(true);
  }, 30000);
  it('uses a constant number of SQL queries for one or twenty thread rows and stable cursor pages', async () => {
    const initial = await listThreads(payload, guest, {
      locale: 'ru',
      category: `forum-${run}`,
      filter: 'new',
    });
    const oneSpy = vi.spyOn(payload.db.pool, 'query');
    await listThreads(payload, guest, { locale: 'ru', category: `forum-${run}`, filter: 'new' });
    const small = oneSpy.mock.calls.length;
    oneSpy.mockRestore();
    for (let index = 0; index < 21; index++)
      keep(
        'threads',
        await payload.create({
          collection: 'threads',
          overrideAccess: true,
          data: {
            category,
            author: users[2]?.id ?? 0,
            title: `Запись ${index}`,
            body: forumLexicalBody('Проверка пагинации'),
            language: 'ru',
            status: 'visible',
            isPinned: index === 0,
          },
        }),
      );
    const manySpy = vi.spyOn(payload.db.pool, 'query');
    const page = await listThreads(payload, guest, {
      locale: 'ru',
      category: `forum-${run}`,
      filter: 'new',
    });
    const large = manySpy.mock.calls.length;
    manySpy.mockRestore();
    expect(small).toBeGreaterThan(0);
    expect(large).toBe(small);
    expect(page.items).toHaveLength(20);
    expect(page.items[0]?.isPinned).toBe(true);
    const next = await listThreads(payload, guest, {
      locale: 'ru',
      category: `forum-${run}`,
      filter: 'new',
      cursor: page.nextCursor ?? undefined,
    });
    expect(next.items.some((item) => page.items.some((first) => first.id === item.id))).toBe(false);
    expect(initial.items.length + 21).toBe(page.items.length + next.items.length);
  }, 60000);
  it('auto-links a published video and refuses guests, forged ownership and cross-origin writes', async () => {
    const linked = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { and: [{ linkedCollection: { equals: 'videos' } }, { linkedId: { equals: video } }] },
    });
    const id = linked.docs[0]?.id ?? 0;
    expect(id).toBeGreaterThan(0);
    expect(
      (await readThread(payload, guest, { id, locale: 'ru', sort: 'oldest' })).thread.linkedContent
        ?.kind,
    ).toBe('videos');
    for (let index = 0; index < 2; index++) {
      const response = await handleForumGet(
        new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/forum/thread?id=${id}`),
        'thread',
      );
      expect(response.status).toBe(200);
    }
    expect(
      (await payload.findByID({ collection: 'threads', id, overrideAccess: true, depth: 0 }))
        .viewsCount,
    ).toBe(1);
    await expect(
      runForumAction('reply', { thread, body: 'Гость' }, new Headers()),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      runForumAction('reply', { thread, body: 'Обход', author: users[1]?.id }, actor(0)),
    ).rejects.toMatchObject({ status: 400 });
    const rejected = await handleForumPost(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/forum/reply`, {
        method: 'POST',
        headers: { origin: 'https://foreign.invalid' },
        body: JSON.stringify({ thread, body: 'Обход' }),
      }),
      'reply',
    );
    expect(rejected.status).toBe(403);
  }, 30000);
});

describe('new-member safety journey', () => {
  it('requires current rules, hides unsafe text and keeps first posts private; only human approvals grant trust', async () => {
    const member = keep(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory('uk', (run + 5) % 1_000_000_000),
          createdAt: new Date(Date.now() - 12 * 3600000).toISOString(),
        },
      }),
    );
    users.push(member);
    const session = await issueSession(payload, member, false, new Headers());
    const authorHeaders = new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    const input = {
      category,
      title: 'Поговоримо разом',
      body: 'Спасибо, ця пісня поруч',
      language: 'other',
      locale: 'uk',
    };
    await expect(runForumAction('createThread', input, authorHeaders)).rejects.toMatchObject({
      code: 'rulesRequired',
      status: 409,
    });
    await acceptFixtureRules(payload, member.id);
    const first = await runForumAction('createThread', input, authorHeaders);
    const ownReq = await createLocalReq(
      {
        user: await payload.findByID({ collection: 'users', id: member.id, overrideAccess: true }),
      },
      payload,
    );
    const own = await readThread(payload, ownReq, {
      id: first.id ?? 0,
      locale: 'uk',
      sort: 'oldest',
    });
    expect(own.thread).toMatchObject({
      moderationStatus: 'pending',
      body: input.body,
    });
    expect(own.thread.averageReviewMinutes).toBeGreaterThanOrEqual(1);
    expect(own.thread.averageReviewMinutes).toBe(await averageReviewMinutes(payload));
    await expect(
      readThread(payload, guest, { id: first.id ?? 0, locale: 'uk', sort: 'oldest' }),
    ).rejects.toMatchObject({ status: 404 });
    const hateful = await runForumAction(
      'createThread',
      { ...input, title: 'Проверка границы', body: 'Геїв треба вбивати' },
      authorHeaders,
    );
    expect(
      await payload.findByID({ collection: 'threads', id: hateful.id ?? 0, overrideAccess: true }),
    ).toMatchObject({ status: 'hidden', moderationPriority: 1 });
    await expect(
      runForumAction('createThread', { ...input, title: 'Третя поспіль' }, authorHeaders),
    ).rejects.toMatchObject({ code: 'rateLimit', status: 429 });
    expect(
      (await payload.findByID({ collection: 'users', id: member.id, overrideAccess: true }))
        .bannedAt,
    ).toBeFalsy();
    await (await getReadyRedis()).del(`forum:posts:${member.id}`);
    keep('forumCategories', {
      id: await createTrustedForumHistory(payload, [member.id], `safety-${run}`),
    });
    await payload.update({
      collection: 'users',
      id: member.id,
      overrideAccess: true,
      data: { createdAt: new Date(Date.now() - 4 * 86400000).toISOString() },
    });
    const trusted = await runForumAction(
      'createThread',
      { ...input, title: 'Посилання на пісню', body: 'Слухаю https://example.invalid/song' },
      authorHeaders,
    );
    expect(
      (await payload.findByID({ collection: 'threads', id: trusted.id ?? 0, overrideAccess: true }))
        .status,
    ).toBe('visible');
    await payload.update({
      collection: 'users',
      id: member.id,
      overrideAccess: true,
      data: { trustRevokedAt: new Date().toISOString() },
    });
    const revoked = await runForumAction(
      'createThread',
      { ...input, title: 'Повернення до перевірки', body: 'Я знову тут' },
      authorHeaders,
    );
    expect(
      (await payload.findByID({ collection: 'threads', id: revoked.id ?? 0, overrideAccess: true }))
        .status,
    ).toBe('pending');
  }, 30000);
});

describe('review-time measurement on PostgreSQL', () => {
  it('uses the first decision after the current revision and excludes older resolved subjects', async () => {
    const clock = Date.parse('2001-02-02T00:00:00Z');
    const minute = 60000;
    for (const [index, submitted, edited, decisions] of [
      [
        0,
        clock - 120 * minute,
        clock - 60 * minute,
        [clock - 110 * minute, clock - 55 * minute, clock - 30 * minute],
      ],
      [1, clock - 90 * minute, null, [clock - 81 * minute]],
      [2, clock - 40 * 86400000, null, [clock - 39 * 86400000, clock - 20 * minute]],
    ] as const) {
      const target = keep(
        'threads',
        await payload.create({
          collection: 'threads',
          overrideAccess: true,
          data: {
            author: users[0]?.id ?? 0,
            category,
            title: `Время проверки ${index}`,
            body: forumLexicalBody('Проверка времени'),
            language: 'ru',
            status: 'hidden',
            createdAt: new Date(submitted).toISOString(),
            ...(edited ? { editedAt: new Date(edited).toISOString() } : {}),
          },
        }),
      );
      for (const [position, decision] of decisions.entries())
        keep(
          'moderationActions',
          await payload.create({
            collection: 'moderationActions',
            overrideAccess: true,
            data: {
              moderator: users[2]?.id ?? 0,
              targetCollection: 'threads',
              targetId: target.id,
              action: position === 0 ? 'approve' : 'hide',
              reason: 'Проверка расчёта времени',
              createdAt: new Date(decision).toISOString(),
            },
          }),
        );
    }
    expect(await averageReviewMinutes(payload, clock)).toBe(7);
  });
});
