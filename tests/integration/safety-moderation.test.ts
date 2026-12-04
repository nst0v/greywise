import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { forumTransaction } from '@/modules/forum/transaction';
import { signAppealToken } from '@/modules/safety/appeal-token';
import { submitAppeal, reviewAppeal } from '@/modules/safety/appeals';
import { safetyContext, safetyQueue, safetyMine } from '@/modules/safety/read';
import { createSafetyReport } from '@/modules/safety/report';
import { resolveSafety } from '@/modules/safety/resolve';
import { submitTokenAppeal } from '@/modules/safety/token-appeal';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const headers: Headers[] = [];
const threads: number[] = [];
let category = 0;
const run = Date.now();
function actor(index: number) {
  const value = headers[index];
  if (!value) throw new Error('Missing fixture');
  return value;
}
function member(index: number) {
  const value = users[index];
  if (!value) throw new Error('Missing fixture');
  return value;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [index, role] of (
    ['fan', 'fan', 'moderator', 'moderator', 'admin'] as const
  ).entries()) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: {
        ...userFactory(index === 1 ? 'uk' : 'ru', (run + index) % 1_000_000_000, role),
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
    });
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    headers.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  category = (
    await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      data: {
        title: 'Проверка безопасности',
        slug: `safety-${run}`,
        singleLanguage: true,
        _status: 'published',
        isAdult: false,
        isVipOnly: false,
      },
    })
  ).id;
  for (let index = 0; index < 10; index++)
    threads.push(
      (
        await payload.create({
          collection: 'threads',
          overrideAccess: true,
          context: { forumModeration: true },
          data: {
            category,
            author: member(0).id,
            title: `Обсуждение ${index}`,
            markdown: `Текст ${index}`,
            body: forumLexicalBody(`Текст ${index}`),
            language: 'ru',
            status: 'visible',
          },
        })
      ).id,
    );
}, 60000);
afterAll(async () => {
  if (!payload) return;
  const ids = users.map((user) => user.id);
  try {
    await payload.delete({
      collection: 'appeals',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    for (const [collection, field] of [
      ['reports', 'reporter'],
      ['moderationActions', 'moderator'],
      ['privateDataViews', 'moderator'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      where: { id: { in: threads } },
    });
    if (category)
      await payload.delete({ collection: 'forumCategories', id: category, overrideAccess: true });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  } finally {
    await payload.destroy();
  }
}, 60000);
describe('human moderation and reports on PostgreSQL', () => {
  it('prioritizes hate, rejects a fan decision and resolves ten reports with localized notices', async () => {
    for (const [index, id] of threads.entries())
      await forumTransaction(actor(1), (context) =>
        createSafetyReport(context, {
          collection: 'threads',
          id,
          reason: index === 9 ? 'hate' : 'spam',
          locale: 'uk',
        }),
      );
    const queue = await safetyQueue(actor(2), {});
    expect(queue.docs[0]).toMatchObject({ id: threads[9], priority: 1 });
    const targets = threads.map((id) => ({ collection: 'threads' as const, id }));
    await expect(
      forumTransaction(actor(1), (context) =>
        resolveSafety(context, {
          targets,
          action: 'hide',
          reason: 'Травля участника',
          locale: 'ru',
        }),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await forumTransaction(actor(2), (context) =>
      resolveSafety(context, { targets, action: 'hide', reason: 'Травля участника', locale: 'ru' }),
    );
    const mine = await safetyMine(actor(1));
    expect(mine.reports).toHaveLength(10);
    expect(
      mine.reports.every(
        (report) => report.status === 'resolved' && report.resolution?.includes('Дякуємо'),
      ),
    ).toBe(true);
    expect(
      await payload.count({
        collection: 'notifications',
        overrideAccess: true,
        where: { user: { equals: member(1).id }, type: { equals: 'moderation' } },
      }),
    ).toMatchObject({ totalDocs: 10 });
    expect(
      await payload.count({
        collection: 'moderationActions',
        overrideAccess: true,
        where: { moderator: { equals: member(2).id } },
      }),
    ).toMatchObject({ totalDocs: 10 });
  });
  it('audits private context and denies journal access to ordinary moderators', async () => {
    await safetyContext(actor(2), { collection: 'threads', id: threads[0] ?? 0 });
    expect(
      await payload.count({
        collection: 'privateDataViews',
        overrideAccess: true,
        where: { moderator: { equals: member(2).id } },
      }),
    ).toMatchObject({ totalDocs: 1 });
    await expect(
      payload.find({ collection: 'moderationActions', overrideAccess: false, user: member(2) }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('allows only the affected fan to appeal and requires a second moderator', async () => {
    const action = (
      await payload.find({
        collection: 'moderationActions',
        overrideAccess: true,
        limit: 1,
        where: { targetUser: { equals: member(0).id }, action: { equals: 'hide' } },
      })
    ).docs[0];
    if (!action) throw new Error('Missing action');
    await expect(
      forumTransaction(actor(1), (context) =>
        submitAppeal(context, {
          action: action.id,
          message: 'Пересмотрите, пожалуйста',
          locale: 'uk',
        }),
      ),
    ).rejects.toMatchObject({ status: 403 });
    const appeal = await forumTransaction(actor(0), (context) =>
      submitAppeal(context, {
        action: action.id,
        message: 'Пересмотрите, пожалуйста',
        locale: 'ru',
      }),
    );
    await expect(
      forumTransaction(actor(2), (context) =>
        reviewAppeal(context, {
          id: appeal.id,
          decision: 'approved',
          reason: 'Ошибка решения',
          locale: 'ru',
        }),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await forumTransaction(actor(3), (context) =>
      reviewAppeal(context, {
        id: appeal.id,
        decision: 'approved',
        reason: 'Ошибка решения',
        locale: 'ru',
      }),
    );
    expect(
      await payload.findByID({
        collection: 'threads',
        id: action.targetId ?? 0,
        overrideAccess: true,
      }),
    ).toMatchObject({ status: 'visible' });
  });
  it('lets a banned fan appeal with an expiring action link without restoring a session', async () => {
    await forumTransaction(actor(2), (context) =>
      resolveSafety(context, {
        targets: [{ collection: 'threads', id: threads[1] ?? 0 }],
        action: 'ban',
        reason: 'Повторная травля',
        locale: 'ru',
      }),
    );
    const action = (
      await payload.find({
        collection: 'moderationActions',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-id',
        where: { targetUser: { equals: member(0).id }, action: { equals: 'ban' } },
      })
    ).docs[0];
    if (!action) throw new Error('Missing ban');
    await expect(safetyMine(actor(0))).rejects.toMatchObject({ status: 401 });
    const token = signAppealToken(action.id, member(0).id, env.PAYLOAD_SECRET, 24);
    const result = await submitTokenAppeal(
      { token, message: 'Прошу другого модератора разобраться', locale: 'ru' },
      new Headers(),
    );
    expect(
      await submitTokenAppeal(
        { token, message: 'Повторная отправка', locale: 'ru' },
        new Headers(),
      ),
    ).toEqual(result);
    await expect(
      submitTokenAppeal({ token: `${token}x`, message: 'Подделка', locale: 'ru' }, new Headers()),
    ).rejects.toMatchObject({ status: 410 });
    await expect(
      forumTransaction(actor(2), (context) =>
        reviewAppeal(context, {
          id: result.id,
          decision: 'approved',
          reason: 'Ошибка решения',
          locale: 'ru',
        }),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await forumTransaction(actor(3), (context) =>
      reviewAppeal(context, {
        id: result.id,
        decision: 'approved',
        reason: 'Ошибка решения',
        locale: 'ru',
      }),
    );
    expect(
      (await payload.findByID({ collection: 'users', id: member(0).id, overrideAccess: true }))
        .bannedAt,
    ).toBeNull();
    await expect(safetyMine(actor(0))).rejects.toMatchObject({ status: 401 });
  });
  it('does not undo a newer independent ban when reviewing an older ban appeal', async () => {
    const targets = [{ collection: 'threads' as const, id: threads[2] ?? 0 }];
    await forumTransaction(actor(2), (context) =>
      resolveSafety(context, { targets, action: 'ban', reason: 'Первое решение', locale: 'ru' }),
    );
    const old = (
      await payload.find({
        collection: 'moderationActions',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-id',
        where: { targetUser: { equals: member(0).id }, action: { equals: 'ban' } },
      })
    ).docs[0];
    if (!old) throw new Error('Missing ban');
    const appeal = await submitTokenAppeal(
      {
        token: signAppealToken(old.id, member(0).id, env.PAYLOAD_SECRET, 24),
        message: 'Прошу пересмотреть первое решение',
        locale: 'ru',
      },
      new Headers(),
    );
    await forumTransaction(actor(2), (context) =>
      resolveSafety(context, { targets, action: 'ban', reason: 'Другое нарушение', locale: 'ru' }),
    );
    const latest = await payload.findByID({
      collection: 'users',
      id: member(0).id,
      overrideAccess: true,
    });
    await expect(
      forumTransaction(actor(3), (context) =>
        reviewAppeal(context, {
          id: appeal.id,
          decision: 'approved',
          reason: 'Отменяем первое решение',
          locale: 'ru',
        }),
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (await payload.findByID({ collection: 'users', id: member(0).id, overrideAccess: true }))
        .bannedAt,
    ).toBe(latest.bannedAt);
    expect(
      (await payload.findByID({ collection: 'appeals', id: appeal.id, overrideAccess: true }))
        .status,
    ).toBe('pending');
  });
});
