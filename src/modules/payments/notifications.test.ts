import { describe, expect, it, vi } from 'vitest';

import { deliverNotification } from '@/modules/notifications/delivery';

import { deliverPaymentMessage, queuePaymentMessage, renderPaymentMessage } from './notifications';

import type { Subscription } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_SITE_URL: 'https://example.test' } }));
vi.mock('@/modules/notifications/delivery', () => ({ deliverNotification: vi.fn() }));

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

describe('payment message rendering and unified delivery', () => {
  it.each(['ru', 'uk'] as const)(
    'renders %s with recipient timezone and minor-unit amount',
    async (locale) => {
      const result = await renderPaymentMessage(
        { locale, timezone: 'Europe/Kyiv' },
        subscription,
        'reminder',
      );
      expect(result.html).toContain(`lang="${locale}"`);
      expect(result.href).toBe(`https://example.test/${locale}/account/billing`);
      expect(result.body).toContain('4,99');
      expect(result.subject).toBe(
        locale === 'ru' ? 'Подписка скоро продлится' : 'Незабаром продовжимо підписку',
      );
      if (locale === 'uk') expect(result.body).not.toMatch(/[ыэъё]/iu);
    },
  );

  it('deduplicates by billing period and kind; the shared creation listener queues delivery', async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce({ totalDocs: 0 })
      .mockResolvedValue({ totalDocs: 1 });
    const create = vi.fn();
    const queue = vi.fn();
    const req = { payload: { find, create, jobs: { queue } } } as unknown as PayloadRequest;
    await queuePaymentMessage(req, subscription, 'dunning0');
    await queuePaymentMessage(req, subscription, 'dunning0');
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'dunning',
          dedupeKey: 'payment:4:2026-02-01T00:00:00.000Z:dunning0',
          user: 8,
        }),
      }),
    );
    expect(queue).not.toHaveBeenCalled();
  });

  it('uses the paused renewal date in copy and durable event key', async () => {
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
    const create = vi.fn();
    await queuePaymentMessage(
      {
        payload: { find: vi.fn().mockResolvedValue({ totalDocs: 0 }), create },
      } as unknown as PayloadRequest,
      paused,
      'reminder',
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'renewal',
          groupKey: 'payment:4:2026-03-01T00:00:00.000Z:reminder',
          payload: expect.objectContaining({ periodEnd: paused.pauseUntil }),
        }),
      }),
    );
  });

  it('keeps already queued payment-message jobs on the shared preference and receipt path', async () => {
    const payload = {} as Payload;
    await deliverPaymentMessage(payload, 21);
    expect(deliverNotification).toHaveBeenCalledWith(payload, 21);
  });
});
