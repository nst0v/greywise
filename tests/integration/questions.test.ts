import { randomInt, randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { plainBody } from '@/modules/forum/content-threads';
import { notifyPublication } from '@/modules/notifications/producers';
import { mutateQuestion } from '@/modules/questions/mutations';
import { visibleAnswerNotices } from '@/modules/questions/notifications';
import { readQuestions } from '@/modules/questions/read';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';
import { acceptFixtureRules } from '../helpers/forum-trust';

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
    for (let i = 0; i < 2; i++)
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
    await mutateQuestion('follow', { ...like, active: false }, fan.headers);
    expect(await visibleAnswerNotices(payload, fan.user, [id])).not.toContain(id);
    for (let i = 0; i < 2; i++)
      expect(await mutateQuestion('like', { ...like, active: false }, fan.headers)).toMatchObject({
        likes: 0,
      });
    await mutateQuestion('remove', { id }, author.headers);
    expect(await visibleAnswerNotices(payload, author.user, [id])).not.toContain(id);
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
  }, 30000);
});
