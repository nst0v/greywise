import { describe, expect, it, vi } from 'vitest';

import { deliverPaymentMessage, queuePaymentMessage, renderPaymentMessage } from './notifications';

import type { Subscription } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const fixture = vi.hoisted(() => ({
  req: undefined as unknown as PayloadRequest,
  db: { execute: vi.fn().mockResolvedValue({ rows: [] }) },
}));
vi.mock('@/lib/env', () => ({
  env: { NEXT_PUBLIC_SITE_URL: 'https://example.test', TELEGRAM_BOT_TOKEN: 'reserved-test-token' },
}));
vi.mock('./transaction', () => ({
  relationId: (value: number | { id: number }) => (typeof value === 'number' ? value : value.id),
  paymentTransaction: async (
    _payload: unknown,
    _user: unknown,
    run: (req: PayloadRequest, db: typeof fixture.db) => Promise<unknown>,
  ) => run(fixture.req, fixture.db),
}));

const subscription = {
  id: 4,
  user: 8,
  status: 'pastDue',
  currentPeriodStart: '2026-01-01T00:00:00.000Z',
  currentPeriodEnd: '2026-02-01T00:00:00.000Z',
  graceEndsAt: '2026-02-04T00:00:00.000Z',
  amount: 499,
  currency: 'EUR',
} as Subscription;

describe('payment message delivery', () => {
  it.each(['ru', 'uk'] as const)(
    'renders stored %s language, viewer timezone and EUR amount',
    async (locale) => {
      const result = await renderPaymentMessage(
        { locale, timezone: 'Europe/Kyiv' },
        subscription,
        'reminder',
      );
      expect(result.html).toContain(`lang="${locale}"`);
      expect(result.href).toBe(`https://example.test/${locale}/account/billing`);
      expect(result.body).toMatch(/€|EUR/u);
      expect(result.body).toContain('4,99');
      expect(result.subject).toBe(
        locale === 'ru' ? 'Подписка скоро продлится' : 'Незабаром продовжимо підписку',
      );
      if (locale === 'uk') expect(result.body).not.toMatch(/[ыэъё]/iu);
    },
  );

  it('deduplicates scheduling by subscription, billing period and message kind', async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce({ totalDocs: 0 })
      .mockResolvedValueOnce({ totalDocs: 1 });
    const create = vi.fn().mockResolvedValue({ id: 20 });
    const queue = vi.fn();
    const req = { payload: { find, create, jobs: { queue } } } as unknown as PayloadRequest;
    await queuePaymentMessage(req, subscription, 'dunning0');
    await queuePaymentMessage(req, subscription, 'dunning0');
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          groupKey: 'payment:4:2026-02-01T00:00:00.000Z:dunning0',
          user: 8,
        }),
      }),
    );
    expect(queue).toHaveBeenCalledTimes(1);
  });

  it('uses the paused renewal date in reminder copy, grouping and delivery', async () => {
    const paused = {
      ...subscription,
      status: 'active',
      pauseUntil: '2026-03-01T00:00:00.000Z',
    } as Subscription;
    const rendered = await renderPaymentMessage(
      { locale: 'ru', timezone: 'UTC' },
      paused,
      'reminder',
    );
    expect(rendered.body).toContain('марта');
    const notification = {
      id: 21,
      user: 8,
      payload: { kind: 'reminder', subscriptionId: 4, periodEnd: paused.pauseUntil },
    };
    const create = vi.fn().mockResolvedValue(notification);
    const sendEmail = vi.fn();
    const payload = {
      find: vi.fn().mockResolvedValue({ totalDocs: 0, docs: [] }),
      create,
      jobs: { queue: vi.fn() },
      findByID: vi.fn(async ({ collection }: { collection: string }) =>
        collection === 'notifications'
          ? notification
          : collection === 'users'
            ? { locale: 'ru', timezone: 'UTC', email: 'fan@example.invalid', _verified: true }
            : paused,
      ),
      update: vi.fn(async ({ data }: { data: { payload: typeof notification.payload } }) => {
        notification.payload = data.payload;
        return notification;
      }),
      sendEmail,
    } as unknown as Payload;
    fixture.req = { payload } as unknown as PayloadRequest;
    await queuePaymentMessage(fixture.req, paused, 'reminder');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          groupKey: 'payment:4:2026-03-01T00:00:00.000Z:reminder',
          payload: expect.objectContaining({ periodEnd: paused.pauseUntil }),
        }),
      }),
    );
    await deliverPaymentMessage(payload, 21);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(notification.payload).toMatchObject({ email: 'sent' });
  });

  it('does not repeat a sent email when Telegram retries after failure', async () => {
    const notification = {
      id: 20,
      user: 8,
      payload: { kind: 'dunning0', subscriptionId: 4, periodEnd: subscription.currentPeriodEnd },
    };
    const user = {
      id: 8,
      locale: 'uk',
      timezone: 'Europe/Kyiv',
      email: 'fan@example.invalid',
      _verified: true,
      telegramId: '12345',
    };
    const sendEmail = vi.fn().mockResolvedValue(undefined);
    const findByID = vi.fn(async ({ collection }: { collection: string }) =>
      collection === 'notifications' ? notification : collection === 'users' ? user : subscription,
    );
    const update = vi.fn(async ({ data }: { data: { payload: typeof notification.payload } }) => {
      notification.payload = data.payload;
      return notification;
    });
    const payload = {
      findByID,
      find: vi.fn().mockResolvedValue({ docs: [] }),
      update,
      sendEmail,
    } as unknown as Payload;
    fixture.req = { payload } as unknown as PayloadRequest;
    const transport = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', transport);
    try {
      await expect(deliverPaymentMessage(payload, 20)).rejects.toThrow('Telegram');
      await deliverPaymentMessage(payload, 20);
      await deliverPaymentMessage(payload, 20);
      expect(sendEmail).toHaveBeenCalledTimes(1);
      expect(transport).toHaveBeenCalledTimes(2);
      expect(notification.payload).toMatchObject({ email: 'sent', telegram: 'sent' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('honors disabled channels and discards stale reminders after cancellation', async () => {
    const notification = {
      id: 20,
      user: 8,
      payload: { kind: 'reminder', subscriptionId: 4, periodEnd: subscription.currentPeriodEnd },
    };
    const sendEmail = vi.fn();
    const payload = {
      findByID: vi.fn(async ({ collection }: { collection: string }) =>
        collection === 'notifications'
          ? notification
          : collection === 'users'
            ? { locale: 'ru', timezone: 'UTC', email: 'fan@example.invalid', _verified: true }
            : { ...subscription, status: 'canceled' },
      ),
      find: vi.fn().mockResolvedValue({ docs: [{ enabled: false }] }),
      update: vi.fn(async ({ data }: { data: { payload: typeof notification.payload } }) => {
        notification.payload = data.payload;
        return notification;
      }),
      sendEmail,
    } as unknown as Payload;
    fixture.req = { payload } as unknown as PayloadRequest;
    await deliverPaymentMessage(payload, 20);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(notification.payload).toMatchObject({ email: 'skipped', telegram: 'skipped' });
  });
});
