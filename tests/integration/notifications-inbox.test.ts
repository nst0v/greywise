import { randomInt, randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { forumLexicalBody } from '@/modules/forum/markdown';
import {
  queueAnnouncementBatch,
  scheduleAnnouncement,
} from '@/modules/notifications/announcements';
import { getNotificationInbox, markNotificationsRead } from '@/modules/notifications/inbox';
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from '@/modules/notifications/preferences';
import { signUnsubscribeToken, unsubscribeEmail } from '@/modules/notifications/unsubscribe';
import { userFactory } from '@/testing/factories/identity';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let fan: User;
let artist: User;
const noticeIds: number[] = [];
const announcementIds: number[] = [];
const categoryIds: number[] = [];
const threadIds: number[] = [];
async function notice(user: User, groupKey: string, extra: Record<string, unknown> = {}) {
  const row = await payload.create({
    collection: 'notifications',
    overrideAccess: true,
    depth: 0,
    data: {
      user: user.id,
      type: 'reply',
      groupKey,
      payload: {
        channels: ['inApp'],
        localized: {
          ru: { title: 'Есть ответ', body: 'Русский текст' },
          uk: { title: 'Тобі відповіли', body: 'Український текст' },
        },
        ...extra,
      },
    },
  });
  noticeIds.push(row.id);
  return row;
}
beforeAll(async () => {
  payload = await getPayloadClient();
  fan = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('uk', randomInt(100_000_000, 900_000_000)),
  });
  artist = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
  });
}, 30000);
afterAll(async () => {
  if (!payload) return;
  try {
    if (noticeIds.length) {
      await payload.delete({
        collection: 'notificationDeliveries',
        overrideAccess: true,
        where: { notification: { in: noticeIds } },
      });
      await payload.delete({
        collection: 'notifications',
        overrideAccess: true,
        where: { id: { in: noticeIds } },
      });
    }
    if (announcementIds.length)
      await payload.delete({
        collection: 'announcements',
        overrideAccess: true,
        where: { id: { in: announcementIds } },
      });
    if (threadIds.length) {
      await payload.delete({
        collection: 'threadSubscriptions',
        overrideAccess: true,
        where: { thread: { in: threadIds } },
      });
      await payload.delete({
        collection: 'threads',
        overrideAccess: true,
        where: { id: { in: threadIds } },
      });
    }
    if (categoryIds.length)
      await payload.delete({
        collection: 'forumCategories',
        overrideAccess: true,
        where: { id: { in: categoryIds } },
      });
    const userIds = [fan?.id, artist?.id].filter((id): id is number => typeof id === 'number');
    if (userIds.length) {
      for (const collection of [
        'notificationPrefs',
        'authAuditLogs',
        'badgeEvents',
        'xpEvents',
        'userBadges',
      ] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { user: { in: userIds } },
        });
      await payload.delete({
        collection: 'users',
        overrideAccess: true,
        where: { id: { in: userIds } },
      });
    }
  } finally {
    await payload.destroy();
  }
}, 30000);

describe('private PostgreSQL notification inbox', () => {
  it('groups a busy thread, paginates whole groups and never includes another owner', async () => {
    const busy = `busy:${randomUUID()}`;
    for (let index = 0; index < 3; index++) await notice(fan, busy);
    await notice(artist, `private:${randomUUID()}`);
    for (let index = 0; index < 20; index++) await notice(fan, `single:${randomUUID()}`);
    const first = await getNotificationInbox(payload, fan);
    expect(first.groups).toHaveLength(20);
    expect(first.unread).toBe(23);
    expect(first.nextCursor).not.toBeNull();
    const second = await getNotificationInbox(payload, fan, first.nextCursor);
    expect(second.groups).toHaveLength(1);
    expect(second.groups[0]).toMatchObject({
      key: busy,
      count: 3,
      unread: 3,
      subject: 'Тобі відповіли',
      body: 'Український текст',
      locale: 'uk',
    });
    expect(second.groups[0]?.href).toMatch(/\/uk\/account\/notifications$/u);
    await markNotificationsRead(payload, fan);
    expect((await getNotificationInbox(payload, fan)).unread).toBe(0);
    expect((await getNotificationInbox(payload, artist)).unread).toBe(1);
  }, 30000);

  it('rechecks blocked actors and targeted source visibility before exposing stored text', async () => {
    const privateNotice = await notice(fan, `blocked:${randomUUID()}`, { actorId: artist.id });
    const blockedFan = { ...fan, blockedUsers: [artist.id] };
    expect(
      (await getNotificationInbox(payload, blockedFan)).groups.some(
        (row) => row.id === privateNotice.id,
      ),
    ).toBe(false);
    const announcement = await scheduleAnnouncement(payload, artist, {
      ru: { title: 'Для другого города', body: 'Только адресатам.' },
      uk: { title: 'Для іншого міста', body: 'Лише для адресатів.' },
      startsAt: new Date(Date.now() - 60000).toISOString(),
      audience: 'city',
      city: `elsewhere-${randomUUID()}`,
      channels: ['inApp'],
    });
    announcementIds.push(announcement.id);
    const hidden = await notice(fan, `source:${randomUUID()}`, {
      source: { collection: 'announcements', id: announcement.id },
    });
    expect(
      (await getNotificationInbox(payload, fan)).groups.some((row) => row.id === hidden.id),
    ).toBe(false);
  }, 30000);

  it('saves the full matrix with quiet hours atomically and preserves other users', async () => {
    const initial = await getNotificationPreferences(payload, fan);
    const data = {
      ...initial,
      quietFrom: '22:30',
      quietTo: '08:00',
      timezone: 'Europe/Kyiv',
      matrix: initial.matrix.map((row) => ({ ...row, enabled: row.channel === 'inApp' })),
    };
    expect(await saveNotificationPreferences(payload, fan, data)).toEqual({ ok: true });
    const currentUser = await payload.findByID({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(await getNotificationPreferences(payload, currentUser)).toMatchObject({
      quietFrom: '22:30',
      quietTo: '08:00',
      timezone: 'Europe/Kyiv',
      matrix: data.matrix,
    });
    expect((await getNotificationPreferences(payload, artist)).quietFrom).toBe('');
    await expect(
      saveNotificationPreferences(payload, fan, { ...data, matrix: data.matrix.slice(1) }),
    ).rejects.toThrow();
    await saveNotificationPreferences(payload, fan, {
      matrix: data.matrix,
      quietFrom: '',
      quietTo: '',
    });
    const updatedUser = await payload.findByID({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(await getNotificationPreferences(payload, updatedUser)).toMatchObject({
      quietFrom: '',
      quietTo: '',
      timezone: 'Europe/Kyiv',
    });
    const preserved = await payload.count({
      collection: 'notificationPrefs',
      overrideAccess: true,
      where: { user: { equals: fan.id }, timezone: { equals: 'Europe/Kyiv' } },
    });
    expect(preserved.totalDocs).toBe(data.matrix.length);
  }, 30000);
  it('unsubscribes one email type concurrently without changing the other matrix cells', async () => {
    const before = await getNotificationPreferences(payload, fan);
    const enabled = {
      ...before,
      matrix: before.matrix.map((row) =>
        row.type === 'reply' && row.channel === 'email' ? { ...row, enabled: true } : row,
      ),
    };
    await saveNotificationPreferences(payload, fan, enabled);
    const token = signUnsubscribeToken(fan.id, 'reply', 'uk');
    expect(
      await Promise.all([unsubscribeEmail(payload, token), unsubscribeEmail(payload, token)]),
    ).toEqual(['uk', 'uk']);
    const after = await getNotificationPreferences(payload, fan);
    expect(after.matrix).toEqual(
      enabled.matrix.map((row) =>
        row.type === 'reply' && row.channel === 'email' ? { ...row, enabled: false } : row,
      ),
    );
    expect(await unsubscribeEmail(payload, `${token}x`)).toBeNull();
  }, 30000);
  it('queues a due city announcement once under concurrent scheduler replay', async () => {
    const city = `notification-city-${randomUUID()}`;
    await payload.update({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      data: { city },
      depth: 0,
    });
    const announcement = await scheduleAnnouncement(payload, artist, {
      ru: { title: 'Вечер рядом', body: 'Встречаемся в твоём городе.' },
      uk: { title: 'Вечір поруч', body: 'Побачимося у твоєму місті.' },
      startsAt: new Date(Date.now() - 60000).toISOString(),
      audience: 'city',
      city,
      channels: ['inApp'],
    });
    announcementIds.push(announcement.id);
    await Promise.all([
      queueAnnouncementBatch(payload, announcement.id),
      queueAnnouncementBatch(payload, announcement.id),
    ]);
    const sent = await payload.find({
      collection: 'notifications',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { groupKey: { equals: `announcement:${announcement.id}` } },
    });
    noticeIds.push(...sent.docs.map((row) => row.id));
    expect(sent.totalDocs).toBe(1);
    expect(sent.docs[0]).toMatchObject({
      user: fan.id,
      type: 'announcement',
      payload: {
        localized: { uk: { title: 'Вечір поруч' }, ru: { title: 'Вечер рядом' } },
        channels: ['inApp'],
      },
    });
    const stored = await payload.findByID({
      collection: 'announcements',
      id: announcement.id,
      overrideAccess: true,
      depth: 0,
    });
    expect(stored.deliveryCompletedAt).toBeTruthy();
    await queueAnnouncementBatch(payload, announcement.id);
    expect(
      (
        await payload.count({
          collection: 'notifications',
          overrideAccess: true,
          where: { groupKey: { equals: `announcement:${announcement.id}` } },
        })
      ).totalDocs,
    ).toBe(1);
  }, 30000);
  it('does not persist private announcement copy below its access level or before publication', async () => {
    const city = `notification-private-${randomUUID()}`;
    await payload.update({
      collection: 'users',
      id: fan.id,
      overrideAccess: true,
      data: { city },
      depth: 0,
    });
    const input = {
      ru: { title: 'Закрытый вечер', body: 'Личный текст для подписчиков.' },
      uk: { title: 'Приватний вечір', body: 'Особистий текст для передплатників.' },
      startsAt: new Date(Date.now() - 60000).toISOString(),
      audience: 'city',
      city,
      channels: ['inApp'],
    };
    for (const extra of [{ minLevel: 1 }, { publishedAt: '2035-01-02T18:00:00.000Z' }]) {
      const announcement = await scheduleAnnouncement(payload, artist, input);
      announcementIds.push(announcement.id);
      await payload.update({
        collection: 'announcements',
        id: announcement.id,
        overrideAccess: true,
        depth: 0,
        data: extra,
      });
      await queueAnnouncementBatch(payload, announcement.id);
      expect(
        (
          await payload.count({
            collection: 'notifications',
            overrideAccess: true,
            where: { groupKey: { equals: `announcement:${announcement.id}` } },
          })
        ).totalDocs,
      ).toBe(0);
    }
  }, 30000);
  it('does not disclose a followed thread announcement after its VIP access is gone', async () => {
    const category = await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      depth: 0,
      data: {
        title: 'Тест розмови',
        slug: `notification-thread-${randomUUID()}`,
        _status: 'published',
        singleLanguage: true,
      },
    });
    categoryIds.push(category.id);
    const thread = await payload.create({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      data: {
        title: 'Приватна розмова',
        category: category.id,
        author: fan.id,
        minLevel: 1,
        isVipOnly: true,
        status: 'visible',
        language: 'uk',
        body: forumLexicalBody('Лише для учасників із чинним доступом.'),
      },
    });
    threadIds.push(thread.id);
    await payload.create({
      collection: 'threadSubscriptions',
      overrideAccess: true,
      data: { user: fan.id, thread: thread.id },
    });
    const announcement = await scheduleAnnouncement(payload, artist, {
      ru: { title: 'Продолжим разговор', body: 'Личное сообщение участникам темы.' },
      uk: { title: 'Продовжимо розмову', body: 'Особисте повідомлення учасникам теми.' },
      startsAt: new Date(Date.now() - 60000).toISOString(),
      audience: 'thread',
      thread: thread.id,
      channels: ['inApp'],
    });
    announcementIds.push(announcement.id);
    await queueAnnouncementBatch(payload, announcement.id);
    expect(
      (
        await payload.count({
          collection: 'notifications',
          overrideAccess: true,
          where: { groupKey: { equals: `announcement:${announcement.id}` } },
        })
      ).totalDocs,
    ).toBe(0);
  }, 30000);
});
