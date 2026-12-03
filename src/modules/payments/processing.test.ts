import { describe, expect, it, vi } from 'vitest';

import { applySubscriptionTransition } from './processing';

import type { Subscription } from '@/payload-types';
import type { PayloadRequest } from 'payload';

const current: Subscription = {
  id: 1,
  user: 2,
  plan: 3,
  status: 'active',
  provider: 'fake',
  interval: 'month',
  currency: 'EUR',
  amount: 999,
  currentPeriodStart: '2026-02-01T00:00:00.000Z',
  currentPeriodEnd: '2026-03-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-02-01T00:00:00.000Z',
};

describe('subscription settlement', () => {
  it('never applies stale plan data when an older paid period arrives after a newer one', async () => {
    const update = vi.fn();
    const req = { payload: { update } } as unknown as PayloadRequest;
    const result = await applySubscriptionTransition(
      req,
      current,
      {
        type: 'paymentSucceeded',
        at: '2026-02-02T00:00:00.000Z',
        periodStart: '2026-01-01T00:00:00.000Z',
        periodEnd: '2026-02-01T00:00:00.000Z',
      },
      { plan: 1, amount: 199 },
    );
    expect(result).toBe(current);
    expect(update).not.toHaveBeenCalled();
  });
});
