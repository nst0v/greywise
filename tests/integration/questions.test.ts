import { randomInt, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { plainBody } from '@/modules/forum/content-threads';
import { getNotificationInbox } from '@/modules/notifications/inbox';
import { notifyPublication } from '@/modules/notifications/producers';
import { handleQuestions } from '@/modules/questions/http';
import { mutateQuestion } from '@/modules/questions/mutations';
import { visibleAnswerNotices } from '@/modules/questions/notifications';
import { readQuestions } from '@/modules/questions/read';
import { resolveSitePolicy } from '@/modules/settings/policy';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';
import { acceptFixtureRules } from '../helpers/forum-trust';
import { assertQuestionCleanup, removeQuestionJobs } from '../helpers/question-cleanup';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const posts: number[] = [];
async function actor(role: 'fan' | 'moderator' | 'artist') {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', randomInt(10000000, 90000000), role),
  });
  users.push(user);
  await acceptFixtureRules(payload, user.id);
  const session = await issueFixtureSession(payload, user, false, new Headers());
  return {
    user,
    headers: new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    }),
  };
}
beforeAll(async () => {
  payload = await getPayloadClient();
}, 45000);
afterAll(async () => {
  if (!payload) return;
  try {
    const ids = users.map((row) => row.id);
    if (!ids.length) return;
    await removeQuestionJobs(payload, ids);
    const questions = (
      await payload.find({
        collection: 'fanQuestions',
        overrideAccess: true,
        depth: 0,
        limit: 30,
        where: { author: { in: ids } },
      })
    ).docs.map((row) => row.id);
    if (questions.length) {
      for (const collection of [
        'questionLikes',
        'questionFollows',
        'questionBookmarks',
        'questionAnswers',
      ] as const) {
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { question: { in: questions } },
        });
      }
      await payload.delete({
        collection: 'fanQuestions',
        overrideAccess: true,
        where: { id: { in: questions } },
      });
    }
    if (posts.length)
      await payload.delete({
        collection: 'posts',
        overrideAccess: true,
        where: { id: { in: posts } },
      });
    for (const collection of ['notifications', 'authAuditLogs'] as const)
      await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
    await assertQuestionCleanup(payload, ids);
  } finally {
    await payload.destroy();
  }
}, 30000);

describe('public questions', () => {
  it('serializes the 24-hour limit across locales, keeps tombstones and retries idempotent', async () => {
    const { headers, user } = await actor('fan');
    const input = {
      requestId: randomUUID(),
      language: 'ru',
      body: 'Как ты выбираешь первый кадр?',
    };
    await expect(mutateQuestion('submit', input, new Headers())).rejects.toMatchObject({
      status: 401,
    });
    await expect(mutateQuestion('submit', { ...input, body: '  ' }, headers)).rejects.toMatchObject(
      { status: 400 },
    );
    const [first, retry] = await Promise.all([
      mutateQuestion('submit', input, headers),
      mutateQuestion('submit', input, headers),
    ]);
    expect(first.id).toBe(retry.id);
    expect(
      (await readQuestions({ payload }, { locale: 'ru', tab: 'new', id: first.id })).entries,
    ).toHaveLength(0);
    expect(
      (await readQuestions({ payload, user }, { locale: 'uk', tab: 'mine', id: first.id }))
        .entries[0]?.status,
    ).toBe('pending');
    await mutateQuestion('remove', { id: first.id }, headers);
    const other = (body: string) =>
      mutateQuestion('submit', { requestId: randomUUID(), language: 'uk', body }, headers);
    const attempts = await Promise.allSettled([
      other('Чому саме це фото?'),
      other('Можна показати свій малюнок?'),
    ]);
    expect(attempts.filter((row) => row.status === 'fulfilled')).toHaveLength(1);
    await expect(other('А коли вийде нове відео?')).rejects.toMatchObject({
      status: 429,
      next: expect.any(String),
    });
  }, 30000);
  it('accepts two of three concurrent submissions and scopes pagination to the author and language', async () => {
    const { user, headers } = await actor('fan');
    const results = await Promise.allSettled(
      ['Как выбираешь обложку?', 'Коли буде стрім?', 'Что за фото на стене?'].map((body, index) =>
        mutateQuestion(
          'submit',
          { body, language: index === 1 ? 'uk' : 'ru', requestId: randomUUID() },
          headers,
        ),
      ),
    );
    const saved = results.flatMap((entry) =>
      entry.status === 'fulfilled' ? [entry.value.id] : [],
    );
    expect(saved).toHaveLength(2);
    expect(results.find((entry) => entry.status === 'rejected')).toMatchObject({
      reason: { status: 429 },
    });
    const options = { locale: 'ru' as const, tab: 'mine' as const, limit: 1 };
    const page = await readQuestions({ payload, user }, options);
    if (!page.next) throw new Error('Expected the second page');
    const after = { ...options, cursor: page.next };
    const rest = await readQuestions({ payload, user }, after);
    expect(rest.next).toBeNull();
    expect([...page.entries, ...rest.entries].map((row) => row.id)).toEqual(
      saved.sort((a, b) => b - a),
    );
    await expect(
      readQuestions({ payload, user }, { ...after, locale: 'uk' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(readQuestions({ payload }, after)).rejects.toMatchObject({ status: 403 });
  }, 30000);
  it('keeps likes independent of private follows and moves a bilingual reply out of ranking exactly once', async () => {
    const author = await actor('fan');
    const fan = await actor('fan');
    const artist = await actor('artist');
    const moderator = await actor('moderator');
    const { id } = await payload.create({
      collection: 'fanQuestions',
      overrideAccess: true,
      data: {
        author: author.user.id,
        body: 'Какие фото не вошли в подборку?',
        language: 'ru',
        status: 'visible',
        requestId: randomUUID(),
      },
    });
    const like = { id, active: true };
    await expect(mutateQuestion('like', like, author.headers)).rejects.toMatchObject({
      status: 403,
    });
    await expect(mutateQuestion('bookmark', like, fan.headers)).rejects.toMatchObject({
      status: 403,
    });
    await Promise.all([
      mutateQuestion('like', like, fan.headers),
      mutateQuestion('like', like, fan.headers),
    ]);
    await mutateQuestion('follow', like, fan.headers);
    await mutateQuestion('follow', like, moderator.headers);
    await mutateQuestion('follow', { id, active: false }, moderator.headers);
    const detail = async () => {
      const request = new Request(
        `${env.NEXT_PUBLIC_SITE_URL}/api/questions/list?locale=uk&tab=new&id=${id}`,
        { headers: fan.headers },
      );
      const response = await handleQuestions(request, 'list');
      expect(response.status).toBe(200);
      return response.json() as Promise<unknown>;
    };
    expect(await detail()).toMatchObject({
      entries: [{ id, liked: true, likes: 1, following: true, answer: null }],
    });
    await mutateQuestion('bookmark', like, artist.headers);
    const list = await readQuestions(
      { payload, user: artist.user },
      { locale: 'uk', tab: 'saved' },
    );
    expect(list.entries[0]).toMatchObject({ id, likes: 1, saved: true, following: false });
    const input = {
      id,
      ru: 'Снимки с прогулки покажу отдельно.',
      uk: 'Світлини з прогулянки будуть в окремому дописі.',
    };
    await expect(mutateQuestion('reply', input, moderator.headers)).rejects.toMatchObject({
      status: 403,
    });
    await mutateQuestion('reply', input, artist.headers);
    expect(await detail()).toMatchObject({ entries: [{ id, answer: { body: input.uk } }] });
    const answered = (
      await readQuestions({ payload, user: artist.user }, { locale: 'uk', tab: 'answered', id })
    ).entries[0];
    expect(answered?.answer?.body).toBe(input.uk);
    expect(answered?.likes).toBe(1);
    expect(
      (await readQuestions({ payload }, { locale: 'ru', tab: 'popular' })).entries.some(
        (row) => row.id === id,
      ),
    ).toBe(false);
    const answerId = answered?.draftId;
    if (!answerId) throw new Error('Missing published answer');
    const jobs = await payload.db.drizzle.execute(sql`
      SELECT id FROM payload_jobs WHERE task_slug='notification-publication'
        AND input->>'collection'='questionAnswers' AND input->>'id'=${String(answerId)}
      LIMIT 2
    `);
    expect(jobs.rows).toHaveLength(1);
    await payload.jobs.runByID({ id: Number(jobs.rows[0]?.id), overrideAccess: true });
    const href = new URL(`/ru/questions/${id}`, env.NEXT_PUBLIC_SITE_URL).href;
    const inboxLinks = async (user: User) =>
      (await getNotificationInbox(payload, user)).groups.map((notice) => notice.href);
    expect(await inboxLinks(fan.user)).toContain(href);
    expect(await inboxLinks(author.user)).toContain(href);
    expect(await inboxLinks(moderator.user)).not.toContain(href);
    await notifyPublication(payload, { collection: 'questionAnswers', id: answerId });
    expect(
      (
        await payload.count({
          collection: 'notifications',
          overrideAccess: true,
          where: { dedupeKey: { like: `answer:${id}:` } },
        })
      ).totalDocs,
    ).toBe(2);
    expect(await visibleAnswerNotices(payload, fan.user, [id])).toContain(id);
    expect(
      await visibleAnswerNotices(payload, { ...fan.user, blockedUsers: [author.user.id] }, [id]),
    ).not.toContain(id);
    await mutateQuestion('follow', { ...like, active: false }, fan.headers);
    expect(await inboxLinks(fan.user)).not.toContain(href);
    expect(await visibleAnswerNotices(payload, fan.user, [id])).not.toContain(id);
    for (let i = 0; i < 2; i++)
      expect(await mutateQuestion('like', { ...like, active: false }, fan.headers)).toMatchObject({
        likes: 0,
      });
    await mutateQuestion('remove', { id }, author.headers);
    expect(await detail()).toMatchObject({ entries: [] });
    expect(await visibleAnswerNotices(payload, author.user, [id])).not.toContain(id);
  }, 30000);
  it('preserves both draft translations, keeping stale editors from overwriting them', async () => {
    const artist = await actor('artist');
    const fan = await actor('fan');
    const { id } = await payload.create({
      collection: 'fanQuestions',
      overrideAccess: true,
      data: {
        author: fan.user.id,
        body: 'Где можно прочитать продолжение?',
        language: 'ru',
        status: 'visible',
        requestId: randomUUID(),
      },
    });
    const input = {
      id,
      kind: 'answer',
      locale: 'uk',
      ru: 'Завтра выйдет вторая часть.',
      uk: 'Дочитати історію можна буде завтра.',
    };
    const result = await mutateQuestion('draft', input, artist.headers);
    expect(result).toMatchObject({ collection: 'questionAnswers' });
    await expect(mutateQuestion('draft', input, artist.headers)).rejects.toMatchObject({
      status: 409,
    });
    const draft = await payload.findByID({
      id: result.id,
      collection: 'questionAnswers',
      draft: true,
      overrideAccess: false,
      user: artist.user,
      locale: 'all',
      fallbackLocale: false,
      depth: 0,
    });
    expect(draft).toMatchObject({ body: { ru: input.ru, uk: input.uk }, _status: 'draft' });
    expect(
      (await readQuestions({ payload, user: fan.user }, { locale: 'uk', tab: 'new', id }))
        .entries[0],
    ).toMatchObject({ draftId: null, answer: null });
  }, 30000);
  it('opens a linked draft only to editors', async () => {
    const artist = await actor('artist');
    const fan = await actor('fan');
    const { id } = await payload.create({
      collection: 'fanQuestions',
      overrideAccess: true,
      data: {
        author: fan.user.id,
        body: 'Что было за кадром?',
        language: 'ru',
        status: 'visible',
        requestId: randomUUID(),
      },
    });
    const input = { id, kind: 'post', locale: 'uk' };
    await expect(mutateQuestion('draft', input, fan.headers)).rejects.toMatchObject({
      status: 403,
    });
    const result = await mutateQuestion('draft', input, artist.headers);
    posts.push(result.id);
    expect(
      await payload.findByID({
        collection: 'posts',
        id: result.id,
        user: artist.user,
        overrideAccess: false,
        draft: true,
        depth: 0,
      }),
    ).toMatchObject({
      series: 'answers',
      format: 'answers',
      _status: 'draft',
    });
    const draft = (
      await payload.find({
        collection: 'questionAnswers',
        overrideAccess: true,
        depth: 0,
        draft: true,
        where: { question: { equals: id } },
      })
    ).docs[0];
    expect(draft).toMatchObject({ post: result.id, _status: 'draft' });
    expect(
      (await readQuestions({ payload }, { locale: 'uk', tab: 'new', id })).entries[0],
    ).toMatchObject({ answer: null, draftId: null });

    if (!draft) throw new Error('Missing answer draft');
    const config = {
      user: artist.user,
      overrideAccess: false,
      depth: 0,
      locale: 'uk' as const,
      context: { demoSeed: true },
    };
    const publish = () =>
      payload.update({
        ...config,
        collection: 'questionAnswers',
        id: draft.id,
        data: { singleLanguage: true, _status: 'published' },
      });
    await expect(publish()).rejects.toMatchObject({ status: 400 });
    const post = await payload.update({
      ...config,
      collection: 'posts',
      id: result.id,
      data: {
        _status: 'published',
        singleLanguage: true,
        title: `Про знімання ${id}`,
        body: plainBody('Цього кадру не було у сторіс.'),
        slug: `question-${id}`,
        minLevel: 1,
      },
    });
    await expect(publish()).rejects.toMatchObject({ status: 400 });
    await payload.update({
      ...config,
      collection: 'posts',
      id: post.id,
      data: { minLevel: 0, _status: 'published' },
    });
    await publish();
    const linked = () =>
      readQuestions(
        { payload },
        { locale: 'uk', tab: 'answered', source: { collection: 'posts', id: post.id } },
      );
    expect((await linked()).entries[0]?.answer?.links).toEqual([
      { href: `/journal/question-${id}`, title: post.title },
    ]);
    const disabled = resolveSitePolicy({ featureOverrides: [{ feature: 'blog', enabled: false }] });
    expect(
      (
        await readQuestions(
          { payload, features: disabled.features },
          { locale: 'uk', tab: 'new', id },
        )
      ).entries[0]?.answer,
    ).toBeNull();
    expect(await visibleAnswerNotices(payload, { ...fan.user, locale: 'uk' }, [id])).toContain(id);
    await payload.update({
      ...config,
      collection: 'posts',
      id: post.id,
      data: { minLevel: 1, _status: 'published' },
    });
    expect((await linked()).entries).toEqual([]);
    expect(
      (await readQuestions({ payload }, { locale: 'uk', tab: 'new', id })).entries[0]?.answer,
    ).toBeNull();
    expect(await visibleAnswerNotices(payload, { ...fan.user, locale: 'uk' }, [id])).not.toContain(
      id,
    );
    await payload.update({
      ...config,
      collection: 'questionAnswers',
      id: draft.id,
      data: { body: 'Запис знімали вранці.', _status: 'published' },
    });
    const detail = { locale: 'uk' as const, tab: 'answered' as const, id };
    expect((await readQuestions({ payload }, detail)).entries[0]?.answer).toMatchObject({
      body: 'Запис знімали вранці.',
      links: [],
    });
    expect(
      (await readQuestions({ payload, user: artist.user }, detail)).entries[0]?.answer?.links,
    ).toEqual([{ href: `/journal/question-${id}`, title: post.title }]);
  }, 30000);
});
