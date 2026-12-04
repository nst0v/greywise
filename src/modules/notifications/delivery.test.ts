import { beforeEach, describe, expect, it, vi } from 'vitest';

import { notificationChannels, notificationTypes } from '@/modules/schema/community-constants';

import { notificationCopy } from './copy';
import { deliverNotification } from './delivery';

import type { NotificationType } from './model';
import type { Payload, PayloadRequest } from 'payload';

vi.mock('payload', () => ({
  createLocalReq: async (
    data: { user?: unknown; req?: Record<string, unknown> },
    payload: unknown,
  ) => ({ ...data.req, user: data.user, payload }),
}));
vi.mock('@/modules/payments/transaction', () => ({
  relationId: (value: number | { id: number }) => (typeof value === 'number' ? value : value.id),
  paymentTransaction: async (
    payload: Payload,
    _user: number,
    run: (req: PayloadRequest, db: Payload['db']['drizzle']) => Promise<unknown>,
  ) => run({ payload } as PayloadRequest, payload.db.drizzle),
}));

type Row = Record<string, unknown> & { id: number };
type Options = {
  collection: string;
  id?: number;
  data?: Record<string, unknown>;
  where?: Record<string, unknown>;
};
const equal = (options: Options, name: string) => {
  const value = options.where?.[name];
  return value && typeof value === 'object' ? Reflect.get(value, 'equals') : undefined;
};
function fixture(type: NotificationType = 'reply', locale: 'ru' | 'uk' = 'uk') {
  let now = new Date('2026-12-04T12:00:00Z');
  const user: Row = {
    id: 1,
    locale,
    timezone: 'Europe/Kyiv',
    email: 'fan@example.invalid',
    _verified: true,
    roles: ['fan'],
    blockedUsers: [],
    mutedThreads: [],
  };
  const notification: Row = {
    id: 10,
    type,
    user: 1,
    payload: { locale: locale === 'uk' ? 'ru' : 'uk', href: '/ru/forum/t/example' },
  };
  const link: Row = { id: 3, user: 1, chatId: '1234', linkedAt: '2026-12-01', enabled: true };
  const receipts: Row[] = [];
  const preferences: Row[] = notificationChannels.map((channel, index) => ({
    id: index + 10,
    channel,
    type,
    enabled: true,
  }));
  const sources: Record<string, Row[]> = {};
  const find = vi.fn(async (options: Options) => {
    if (options.collection === 'notifications') return { docs: [notification] };
    if (options.collection === 'notificationPrefs')
      return {
        docs: preferences.filter(
          (row) => row.channel === equal(options, 'channel') && row.type === equal(options, 'type'),
        ),
      };
    if (options.collection === 'notificationDeliveries')
      return {
        docs: receipts.filter(
          (row) =>
            row.notification === equal(options, 'notification') &&
            row.channel === equal(options, 'channel'),
        ),
      };
    if (options.collection === 'telegramLinks') return { docs: link.enabled ? [link] : [] };
    const docs = sources[options.collection] ?? [];
    return { docs, totalDocs: docs.length };
  });
  const findByID = vi.fn(async (options: Options) => {
    if (options.collection === 'users') return user;
    if (options.collection === 'notifications') return notification;
    return sources[options.collection]?.find((row) => row.id === options.id);
  });
  const create = vi.fn(async (options: Options) => {
    const row = { ...options.data, id: receipts.length + 100 };
    receipts.push(row);
    return row;
  });
  const update = vi.fn(async (options: Options) => {
    const row =
      options.collection === 'telegramLinks'
        ? link
        : receipts.find((receipt) => receipt.id === options.id);
    Object.assign(row ?? {}, options.data);
    return row;
  });
  const execute = vi.fn(async () => ({
    rows: [
      {
        count: receipts.filter(
          (row) =>
            row.channel !== 'inApp' &&
            row.status === 'sent' &&
            row.nonTransactional &&
            row.localDay === '2026-12-04',
        ).length,
      },
    ],
  }));
  const queue = vi.fn(async () => ({}));
  const payload = {
    find,
    findByID,
    create,
    update,
    db: { drizzle: { execute } },
    jobs: { queue },
  } as unknown as Payload;
  const email = vi.fn(async (_message: unknown) => {});
  const telegram = vi.fn(async (_message: unknown) => 'sent' as 'sent' | 'blocked');
  return {
    payload,
    email,
    telegram,
    notification,
    user,
    link,
    receipts,
    preferences,
    sources,
    queue,
    execute,
    now: () => now,
    advance: (milliseconds: number) => {
      now = new Date(now.getTime() + milliseconds);
    },
  };
}

beforeEach(() => vi.clearAllMocks());
describe('durable notification delivery', () => {
  it.each(notificationTypes)(
    'delivers %s through every channel in each live recipient locale',
    async (type) => {
      for (const locale of ['ru', 'uk'] as const) {
        const test = fixture(type, locale);
        await deliverNotification(test.payload, 10, test);
        expect(test.email).toHaveBeenCalledOnce();
        expect(test.telegram).toHaveBeenCalledOnce();
        expect(test.email.mock.calls[0]?.[0]).toMatchObject({
          locale,
          subject: notificationCopy[locale].types[type].title,
        });
        const email = test.email.mock.calls[0]?.[0] as {
          html: string;
          headers: Record<string, string>;
          href: string;
        };
        expect(email.html).toContain(`lang="${locale}"`);
        expect(email.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
        expect(email.headers['List-Unsubscribe']).toContain(
          '/api/notifications/unsubscribe?token=',
        );
        expect(email.href).toContain(`/${locale}/forum/`);
        if (locale === 'uk') expect(email.html).not.toMatch(/[ыэъё]/iu);
        expect(test.receipts).toHaveLength(3);
        expect(
          test.receipts.every((receipt) => receipt.status === 'sent' && receipt.locale === locale),
        ).toBe(true);
        await deliverNotification(test.payload, 10, test);
        expect(test.email).toHaveBeenCalledOnce();
        expect(test.telegram).toHaveBeenCalledOnce();
      }
    },
  );
  it('defers external channels during quiet hours and sends the inbox immediately', async () => {
    const test = fixture();
    for (const preference of test.preferences)
      Object.assign(preference, { timezone: 'Europe/Kyiv', quietFrom: '13:00', quietTo: '16:00' });
    await deliverNotification(test.payload, 10, test);
    expect(test.email).not.toHaveBeenCalled();
    expect(test.telegram).not.toHaveBeenCalled();
    expect(test.receipts.find((row) => row.channel === 'inApp')?.status).toBe('sent');
    expect(test.queue).toHaveBeenCalledTimes(2);
    test.advance(2 * 60 * 60_000);
    await deliverNotification(test.payload, 10, test);
    expect(test.email).toHaveBeenCalledOnce();
    expect(test.telegram).toHaveBeenCalledOnce();
  });
  it('never retries a successful channel after another channel fails', async () => {
    const test = fixture('order');
    test.telegram.mockRejectedValueOnce(new Error('offline'));
    await expect(deliverNotification(test.payload, 10, test)).rejects.toThrow('transport failed');
    expect(test.receipts.find((row) => row.channel === 'email')?.status).toBe('sent');
    expect(test.receipts.find((row) => row.channel === 'telegram')).toMatchObject({
      status: 'failed',
      attempts: 1,
    });
    test.advance(60_000);
    await deliverNotification(test.payload, 10, test);
    expect(test.email).toHaveBeenCalledOnce();
    expect(test.telegram).toHaveBeenCalledTimes(2);
    expect(test.receipts.find((row) => row.channel === 'telegram')).toMatchObject({
      status: 'sent',
      attempts: 2,
    });
  });
  it('disables a blocked Telegram channel and does not send it again', async () => {
    const test = fixture('order');
    test.telegram.mockResolvedValue('blocked');
    await deliverNotification(test.payload, 10, test);
    expect(test.link.enabled).toBe(false);
    expect(test.receipts.find((row) => row.channel === 'telegram')).toMatchObject({
      status: 'skipped',
      error: 'bot_blocked',
    });
  });
  it('caps three nontransactional pushes across channels and leaves transactional messages available', async () => {
    const test = fixture();
    for (let id = 1; id <= 3; id++)
      test.receipts.push({
        id,
        channel: 'telegram',
        status: 'sent',
        nonTransactional: true,
        localDay: '2026-12-04',
        notification: id,
      });
    await deliverNotification(test.payload, 10, test);
    expect(test.email).not.toHaveBeenCalled();
    expect(test.telegram).not.toHaveBeenCalled();
    expect(
      test.receipts.find((row) => row.notification === 10 && row.channel === 'email')?.error,
    ).toBe('cap');
    test.notification.id = 11;
    test.notification.type = 'order';
    for (const preference of test.preferences) preference.type = 'order';
    await deliverNotification(test.payload, 11, test);
    expect(test.email).toHaveBeenCalledOnce();
  });
  it.each(['bannedAt', 'deletedAt', 'anonymizedAt'])(
    'suppresses an account with %s',
    async (field) => {
      const test = fixture();
      test.user[field] = '2026-12-01';
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).not.toHaveBeenCalled();
    },
  );
  it('rechecks muted threads, blocked actors and source access', async () => {
    for (const data of [
      { actorId: 2 },
      { threadId: 3 },
      { source: { collection: 'posts', id: 4 } },
    ]) {
      const test = fixture();
      test.user.blockedUsers = [2];
      test.user.mutedThreads = [3];
      test.notification.payload = data;
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).not.toHaveBeenCalled();
      expect(test.receipts.every((row) => row.error === 'source_unavailable')).toBe(true);
    }
  });
  it('honors explicit channel selection and disabled preferences', async () => {
    const test = fixture();
    test.notification.payload = { channels: ['email'] };
    for (const row of test.preferences) if (row.channel === 'email') row.enabled = false;
    await deliverNotification(test.payload, 10, test);
    expect(test.email).not.toHaveBeenCalled();
    expect(test.telegram).not.toHaveBeenCalled();
    expect(test.receipts.every((row) => row.status === 'skipped')).toBe(true);
  });
});

describe('live payment and order projections', () => {
  it('renders the latest order status for its owner and rejects stale or foreign notices', async () => {
    const test = fixture('order');
    test.notification.payload = { orderId: 7, artist: false, status: 'shipped' };
    test.sources.orders = [
      { id: 7, user: 1, number: 'TEST-7', status: 'shipped', trackingNumber: 'TRACK-7' },
    ];
    await deliverNotification(test.payload, 10, test);
    expect(test.email.mock.calls[0]?.[0]).toMatchObject({
      subject: 'Як там твоє замовлення TEST-7',
    });
    const email = test.email.mock.calls[0]?.[0] as { href: string; body: string };
    expect(email.href).toContain('/uk/shop/orders/7');
    expect(email.body).toContain('TRACK-7');
    for (const [user, status] of [
      [2, 'shipped'],
      [1, 'paid'],
    ] as const) {
      const denied = fixture('order');
      denied.notification.payload = { orderId: 7, artist: false, status: 'shipped' };
      denied.sources.orders = [{ id: 7, user, number: 'TEST-7', status }];
      await deliverNotification(denied.payload, 10, denied);
      expect(denied.email).not.toHaveBeenCalled();
      expect(denied.telegram).not.toHaveBeenCalled();
    }
  });
  it('requires an artist/editor role for staff order messages', async () => {
    for (const allowed of [false, true]) {
      const test = fixture('order');
      test.user.roles = [allowed ? 'artist' : 'fan'];
      test.notification.payload = { orderId: 7, artist: true, status: 'paid' };
      test.sources.orders = [{ id: 7, user: 2, number: 'TEST-7', status: 'paid' }];
      await deliverNotification(test.payload, 10, test);
      expect(test.email).toHaveBeenCalledTimes(allowed ? 1 : 0);
      if (allowed)
        expect(test.email.mock.calls[0]?.[0]).toMatchObject({
          href: expect.stringContaining('/admin/shop'),
        });
    }
  });
  it('uses the paused renewal date and suppresses canceled or obsolete reminders', async () => {
    const periodEnd = '2027-01-02T12:00:00.000Z';
    const pauseUntil = '2027-02-02T12:00:00.000Z';
    for (const state of ['valid', 'canceled', 'stale'] as const) {
      const test = fixture('renewal');
      test.notification.payload = {
        kind: 'reminder',
        subscriptionId: 7,
        periodEnd: state === 'stale' ? periodEnd : pauseUntil,
      };
      test.sources.subscriptions = [
        {
          id: 7,
          user: 1,
          amount: 900,
          currency: 'EUR',
          status: 'active',
          currentPeriodEnd: periodEnd,
          pauseUntil,
          cancelAtPeriodEnd: state === 'canceled',
        },
      ];
      await deliverNotification(test.payload, 10, test);
      expect(test.email).toHaveBeenCalledTimes(state === 'valid' ? 1 : 0);
      if (state === 'valid')
        expect(test.email.mock.calls[0]?.[0]).toMatchObject({
          body: expect.stringContaining('лютого'),
        });
    }
  });
  it('defers a channel when its minute budget is exhausted', async () => {
    const test = fixture('order');
    test.execute.mockResolvedValue({ rows: [{ count: 60 }] });
    await deliverNotification(test.payload, 10, test);
    expect(test.email).not.toHaveBeenCalled();
    expect(test.telegram).not.toHaveBeenCalled();
    expect(test.queue).toHaveBeenCalledTimes(2);
    expect(
      test.receipts
        .filter((row) => row.channel !== 'inApp')
        .every((row) => row.status === 'pending' && row.error === 'channel_rate'),
    ).toBe(true);
  });
});

describe('queued source changes', () => {
  it('rebuilds the destination from the recipient’s current localized slug', async () => {
    const test = fixture('post');
    test.notification.payload = {
      source: { collection: 'posts', id: 8 },
      href: '/ru/journal/staryi-adres',
    };
    test.sources.posts = [{ id: 8, slug: 'nova-istoriia', title: 'Нова історія' }];
    await deliverNotification(test.payload, 10, test);
    expect(test.email.mock.calls[0]?.[0]).toMatchObject({
      href: expect.stringContaining('/uk/journal/nova-istoriia'),
    });
  });
  it('resolves both localized album and track slugs', async () => {
    const test = fixture('release');
    test.notification.payload = {
      source: { collection: 'tracks', id: 8 },
      href: '/ru/music/old-album/old-song',
    };
    test.sources.tracks = [{ id: 8, slug: 'pisnia', album: 9 }];
    test.sources.albums = [{ id: 9, slug: 'albom' }];
    await deliverNotification(test.payload, 10, test);
    expect(test.email.mock.calls[0]?.[0]).toMatchObject({
      href: expect.stringContaining('/uk/music/albom/pisnia'),
    });
  });
  it('suppresses canceled, expired and rescheduled event reminders', async () => {
    for (const [status, startsAt] of [
      ['canceled', '2026-12-05T12:00:00Z'],
      ['scheduled', '2026-12-03T12:00:00Z'],
      ['scheduled', '2026-12-06T12:00:00Z'],
    ] as const) {
      const test = fixture('eventReminder');
      test.notification.payload = {
        source: { collection: 'events', id: 8 },
        startsAt: '2026-12-05T12:00:00Z',
      };
      test.sources.events = [{ id: 8, status, startsAt, slug: 'concert' }];
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).not.toHaveBeenCalled();
    }
  });
  it('suppresses revoked awards, deleted replies and moved merch drops', async () => {
    for (const collection of ['userBadges', 'posts_forum', 'products'] as const) {
      const test = fixture();
      test.notification.payload =
        collection === 'userBadges'
          ? { awardId: 8 }
          : collection === 'posts_forum'
            ? { postId: 8 }
            : { source: { collection, id: 8 }, dropAt: '2026-12-05T12:00:00Z' };
      test.sources[collection] = [
        {
          id: 8,
          user: 1,
          revokedAt: collection === 'userBadges' ? '2026-12-04' : null,
          deletedAt: collection === 'posts_forum' ? '2026-12-04' : null,
          isActive: true,
          dropAt: '2026-12-06T12:00:00Z',
        },
      ];
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).not.toHaveBeenCalled();
    }
  });
});

describe('delivery receipts across an upgrade', () => {
  it.each(['sent', 'skipped'] as const)(
    'imports an old payment email marked %s and delivers only the unfinished channel',
    async (status) => {
      const test = fixture('subscription');
      const periodEnd = '2027-01-02T12:00:00.000Z';
      test.notification.updatedAt = '2026-12-03T12:00:00.000Z';
      test.notification.payload = { kind: 'reminder', subscriptionId: 7, periodEnd, email: status };
      test.sources.subscriptions = [
        {
          id: 7,
          user: 1,
          amount: 900,
          currency: 'EUR',
          status: 'active',
          currentPeriodEnd: periodEnd,
        },
      ];
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).toHaveBeenCalledOnce();
      expect(test.receipts.find((row) => row.channel === 'email')).toMatchObject({
        status,
        error: 'legacy_completed',
        attempts: 0,
      });
      if (status === 'sent')
        expect(test.receipts.find((row) => row.channel === 'email')?.sentAt).toBe(
          '2026-12-03T12:00:00.000Z',
        );
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).toHaveBeenCalledOnce();
    },
  );
  it('delivers one recipient-scoped appeal capability to a banned member and reuses its acknowledged receipt', async () => {
    const test = fixture('moderation', 'uk');
    test.user.bannedAt = '2026-12-01T00:00:00Z';
    test.notification.payload = { kind: 'appealLink', actionId: 7, channels: ['email'] };
    test.sources.moderationActions = [
      { id: 7, targetUser: 1, action: 'ban', reason: 'Рішення модератора' },
    ];
    await deliverNotification(test.payload, 10, test);
    await deliverNotification(test.payload, 10, test);
    expect(test.email).toHaveBeenCalledOnce();
    expect(test.email).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'uk',
        href: expect.stringContaining('/uk/account/safety/appeal?token='),
      }),
    );
    expect(test.receipts.find((row) => row.channel === 'email')).toMatchObject({
      status: 'sent',
      attempts: 1,
    });
  });
  it.each(['foreign', 'missing', 'ordinary', 'deleted', 'anonymized'])(
    'does not bypass recipient privacy for a %s appeal/notification',
    async (kind) => {
      const test = fixture('moderation');
      test.user.bannedAt = '2026-12-01T00:00:00Z';
      test.notification.payload =
        kind === 'ordinary' ? {} : { kind: 'appealLink', actionId: 7, channels: ['email'] };
      test.sources.moderationActions =
        kind === 'missing'
          ? []
          : [
              {
                id: 7,
                targetUser: kind === 'foreign' ? 99 : 1,
                action: 'ban',
                reason: 'Private decision',
              },
            ];
      if (kind === 'deleted') test.user.deletedAt = '2026-12-02T00:00:00Z';
      if (kind === 'anonymized') test.user.anonymizedAt = '2026-12-02T00:00:00Z';
      await deliverNotification(test.payload, 10, test);
      expect(test.email).not.toHaveBeenCalled();
      expect(test.telegram).not.toHaveBeenCalled();
    },
  );
  it('honors an explicitly disabled Telegram link for an appeal despite a legacy login identity', async () => {
    const test = fixture('moderation');
    test.user.bannedAt = '2026-12-01T00:00:00Z';
    test.user.telegramId = '1234';
    test.link.enabled = false;
    test.notification.payload = { kind: 'appealLink', actionId: 7, channels: ['telegram'] };
    test.sources.moderationActions = [{ id: 7, targetUser: 1, action: 'ban', reason: 'Decision' }];
    await deliverNotification(test.payload, 10, test);
    expect(test.telegram).not.toHaveBeenCalled();
    expect(test.receipts.find((row) => row.channel === 'telegram')).toMatchObject({
      status: 'skipped',
      error: 'channel_unavailable',
    });
  });
  it('imports an old Telegram completion while leaving the unfinished payment email available', async () => {
    const test = fixture('subscription');
    const periodEnd = '2027-01-02T12:00:00.000Z';
    test.notification.payload = {
      kind: 'dunning0',
      subscriptionId: 7,
      periodEnd,
      telegram: 'sent',
    };
    test.sources.subscriptions = [
      {
        id: 7,
        user: 1,
        amount: 900,
        currency: 'EUR',
        status: 'pastDue',
        currentPeriodEnd: periodEnd,
        graceEndsAt: '2027-01-05T12:00:00.000Z',
      },
    ];
    await deliverNotification(test.payload, 10, test);
    expect(test.email).toHaveBeenCalledOnce();
    expect(test.telegram).not.toHaveBeenCalled();
    expect(test.receipts.find((row) => row.channel === 'telegram')).toMatchObject({
      status: 'sent',
      error: 'legacy_completed',
      attempts: 0,
    });
  });
  it('imports old shop true flags as completed and does not invent a successful transport acknowledgement', async () => {
    const test = fixture('order');
    test.notification.payload = {
      orderId: 7,
      artist: false,
      status: 'paid',
      email: true,
      telegram: false,
    };
    test.sources.orders = [{ id: 7, user: 1, number: 'TEST-7', status: 'paid' }];
    await deliverNotification(test.payload, 10, test);
    expect(test.email).not.toHaveBeenCalled();
    expect(test.telegram).toHaveBeenCalledOnce();
    expect(test.receipts.find((row) => row.channel === 'email')).toMatchObject({
      status: 'skipped',
      error: 'legacy_completed',
      attempts: 0,
    });
  });
  it('never treats arbitrary payload flags or malformed legacy records as delivery receipts', async () => {
    for (const [type, data] of [
      ['reply', { email: 'sent', telegram: true }],
      ['subscription', { kind: 'reminder', email: 'sent' }],
      ['order', { orderId: 7, status: 'paid', email: true }],
    ] as const) {
      const test = fixture(type);
      test.notification.payload = data;
      await deliverNotification(test.payload, 10, test);
      expect(test.email).toHaveBeenCalledOnce();
      expect(test.receipts.every((row) => row.error !== 'legacy_completed')).toBe(true);
    }
  });
});
