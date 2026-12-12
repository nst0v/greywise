import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getContentViewer } from '@/modules/access/viewer';
import { demoWriter } from '@/modules/demo/writer';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { handlePollWrite } from '@/modules/polls/http';
import { listPicks } from '@/modules/polls/picks';
import { listPolls } from '@/modules/polls/read';
import { castVote, setEditorPick } from '@/modules/polls/write';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const run = Date.now();
const users: User[] = [];
const fan = new Headers();
const artist = new Headers();
const guest = new Headers();
let pollId = 0;
let uploadId = 0;
let postId = 0;
let first = '';
let second = '';
const vote = (optionId: string) => ({ pollId, optionId, locale: 'ru' });

beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [headers, role] of [
    [fan, 'fan'],
    [artist, 'artist'],
  ] as const) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true, demoSeed: true },
      data: userFactory('ru', (run + users.length) % 1_000_000_000, role),
    });
    users.push(user);
    const session = await issueFixtureSession(payload, user, false, new Headers());
    headers.set('cookie', session.cookie.split(';')[0] ?? '');
    headers.set('origin', env.NEXT_PUBLIC_SITE_URL);
  }
  const writer = demoWriter(payload);
  const poll = await writer.bilingual('polls', (locale) => ({
    title: locale === 'ru' ? 'Какая тема интереснее?' : 'Яку тему обрати?',
    options: (locale === 'ru'
      ? ['Влог', 'Видеоответы']
      : ['Відеоблог', 'Відповіді на запитання']
    ).map((label) => ({ label })),
    endsAt: new Date(Date.now() + 60_000).toISOString(),
    publishedAt: new Date().toISOString(),
  }));
  pollId = poll.id;
  const stored = await payload.findByID({ collection: 'polls', id: pollId, depth: 0 });
  first = stored.options[0]?.id ?? '';
  second = stored.options[1]?.id ?? '';
  const upload = await writer.create('fanUploads', {
    caption: 'Для новой подборки',
    source: 'upload',
    author: users[0]?.id,
    kind: 'text',
    textBody: 'Несколько строк',
    language: 'ru',
    processingStatus: 'ready',
    status: 'approved',
    rightsConfirmed: true,
    shareAttribution: false,
  });
  uploadId = upload.id;
}, 60000);

afterAll(async () => {
  if (!payload) return;
  if (pollId) {
    await payload.delete({
      collection: 'pollVotes',
      where: { poll: { equals: pollId } },
      overrideAccess: true,
    });
    await payload.delete({ collection: 'polls', id: pollId, overrideAccess: true, trash: true });
  }
  if (postId) {
    await payload.delete({ collection: 'posts', id: postId, trash: true, overrideAccess: true });
    await payload.delete({
      collection: 'threads',
      where: { linkedCollection: { equals: 'posts' }, linkedId: { equals: postId } },
      context: { forumMutation: true },
      overrideAccess: true,
    });
  }
  if (uploadId) {
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE task_slug='fan-upload-notify' AND input->>'uploadId'=${String(uploadId)}`,
    );
    await payload.delete({
      collection: 'threads',
      where: { linkedCollection: { equals: 'fanUploads' }, linkedId: { equals: uploadId } },
      overrideAccess: true,
    });
    await payload.delete({ collection: 'fanUploads', id: uploadId, overrideAccess: true });
  }
  for (const user of users) {
    for (const collection of [
      'notifications',
      'authAuditLogs',
      'badgeEvents',
      'xpEvents',
      'userBadges',
    ] as const)
      await payload.delete({
        collection,
        where: { user: { equals: user.id } },
        overrideAccess: true,
      });
    await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
  }
  await payload.destroy();
}, 60000);

describe('bilingual fan polls and featured works', () => {
  it('requires an authenticated voter, a same-origin request and a real poll option', async () => {
    await expect(castVote(vote(first), guest)).rejects.toMatchObject({ status: 401 });
    await expect(castVote(vote('other'), fan)).rejects.toMatchObject({ status: 400 });
    const request = new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/polls/vote`, {
      method: 'POST',
      body: JSON.stringify(vote(first)),
      headers: { origin: 'https://other.invalid' },
    });
    expect((await handlePollWrite(request, 'vote')).status).toBe(403);
  });
  it('deduplicates retries, moves a vote atomically and shares counts across languages', async () => {
    const results = await Promise.all([castVote(vote(first), fan), castVote(vote(first), fan)]);
    expect(results.map((result) => result.total)).toEqual([1, 1]);
    const moved = await castVote({ ...vote(second), locale: 'uk' }, fan);
    expect(moved.options.map((option) => option.votes)).toEqual([0, 1]);
    const archive = await listPolls(await getContentViewer(guest), 'uk', { id: pollId });
    expect(archive.items[0]).toMatchObject({
      title: 'Яку тему обрати?',
      selected: null,
      total: 1,
      canVote: false,
    });
    expect(archive.items[0]?.options[1]).toMatchObject({
      id: second,
      label: 'Відповіді на запитання',
      percent: 100,
    });
    await expect(
      payload.update({
        collection: 'polls',
        id: pollId,
        overrideAccess: true,
        data: { title: 'Подмена вопроса', _status: 'published' },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('allows publishing the follow-up without changing answers and stops at the deadline', async () => {
    const post = await demoWriter(payload).bilingual('posts', (locale) => ({
      title: locale === 'ru' ? `Итоги ${run}` : `Підсумки ${run}`,
      body: forumLexicalBody(locale === 'ru' ? 'Выбрали влог.' : 'Обрали відеоблог.'),
      author: users[1]?.id,
      slug: `poll-${run}-${locale}`,
      publishedAt: new Date().toISOString(),
      minLevel: 0,
    }));
    postId = post.id;
    await payload.update({
      collection: 'polls',
      id: pollId,
      overrideAccess: true,
      data: { resultPost: postId, _status: 'published' },
    });
    const current = await listPolls(await getContentViewer(guest), 'ru', { id: pollId });
    expect(current.items[0]?.result).toBeNull();
    await payload.db.drizzle.execute(sql`UPDATE polls SET ends_at = now() WHERE id = ${pollId}`);
    await expect(castVote(vote(first), fan)).rejects.toMatchObject({ status: 409 });
    const archive = await listPolls(await getContentViewer(fan), 'ru', { id: pollId });
    expect(archive.items[0]).toMatchObject({
      selected: second,
      open: false,
      canVote: false,
      result: { title: `Итоги ${run}` },
    });
    const translated = await listPolls(await getContentViewer(guest), 'uk', { id: pollId });
    expect(translated.items[0]?.result?.title).toBe(`Підсумки ${run}`);
    await payload.update({
      collection: 'posts',
      id: postId,
      overrideAccess: true,
      data: { minLevel: 1, _status: 'published' },
    });
    const gated = await listPolls(await getContentViewer(guest), 'ru', { id: pollId });
    expect(gated.items[0]?.result).toBeNull();
  });
  it('restricts editorial choices and immediately drops a hidden work from the public view', async () => {
    const input = { id: uploadId, selected: true };
    await expect(setEditorPick(input, fan)).rejects.toMatchObject({ status: 403 });
    await expect(setEditorPick(input, artist)).resolves.toMatchObject({ selected: true });
    const viewer = await getContentViewer(guest);
    expect((await listPicks(viewer)).find((item) => item.id === uploadId)).toMatchObject({
      nickname: null,
    });
    await payload.update({
      collection: 'fanUploads',
      id: uploadId,
      overrideAccess: true,
      context: { demoSeed: true },
      data: { status: 'rejected' },
    });
    expect((await listPicks(viewer)).some((item) => item.id === uploadId)).toBe(false);
    await expect(setEditorPick(input, artist)).rejects.toMatchObject({ status: 404 });
  });
});
