import { describe, expect, it } from 'vitest';

import { subscriptionHasAccess } from '@/modules/entitlements/policy';

import { addBillingPeriod, gracePeriodMs, proratedUpgrade, transitionSubscription } from './state';

import type { SubscriptionState, SubscriptionTransition } from './state';

const start = '2026-01-01T00:00:00.000Z';
const end = '2026-02-01T00:00:00.000Z';
const pending: SubscriptionState = { status: 'pending' };
const active: SubscriptionState = {
  status: 'active',
  currentPeriodStart: start,
  currentPeriodEnd: end,
};
function apply(state: SubscriptionState, event: SubscriptionTransition) {
  const result = transitionSubscription(state, event);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe('subscription transitions', () => {
  it('activates once and renews once even when notifications repeat', () => {
    const event = {
      type: 'paymentSucceeded',
      periodStart: start,
      periodEnd: end,
      at: start,
    } as const;
    const one = apply(pending, event);
    expect(one).toMatchObject({ changed: true, event: 'SubscriptionActivated' });
    expect(apply(one.state, event)).toMatchObject({ changed: false });
    const renewal = {
      ...event,
      periodStart: end,
      periodEnd: addBillingPeriod(end, 'month'),
      at: end,
    };
    const two = apply(one.state, renewal);
    expect(two).toMatchObject({ event: 'SubscriptionRenewed', state: { status: 'active' } });
    expect(apply(two.state, renewal).changed).toBe(false);
    expect(apply(two.state, event).changed).toBe(false);
  });

  it('keeps grace for exactly three days without extending it on repeated failure', () => {
    const failed = apply(active, { type: 'paymentFailed', at: end });
    const deadline = new Date(Date.parse(end) + gracePeriodMs);
    expect(failed.state.graceEndsAt).toBe(deadline.toISOString());
    expect(subscriptionHasAccess(failed.state, new Date(deadline.getTime() - 1))).toBe(true);
    expect(subscriptionHasAccess(failed.state, deadline)).toBe(false);
    expect(apply(failed.state, { type: 'paymentFailed', at: deadline.toISOString() }).changed).toBe(
      false,
    );
    expect(
      apply(failed.state, { type: 'expire', at: new Date(deadline.getTime() - 1).toISOString() })
        .changed,
    ).toBe(false);
    expect(apply(failed.state, { type: 'expire', at: deadline.toISOString() })).toMatchObject({
      event: 'SubscriptionExpired',
      state: { status: 'expired' },
    });
  });

  it('cancels without removing the paid period and refunds remove access immediately', () => {
    const canceled = apply(active, { type: 'cancel', at: start });
    expect(canceled.state.status).toBe('canceled');
    expect(subscriptionHasAccess(canceled.state, new Date(start))).toBe(true);
    expect(apply(canceled.state, { type: 'cancel', at: start }).changed).toBe(false);
    expect(apply(canceled.state, { type: 'expire', at: start }).changed).toBe(false);
    expect(apply(canceled.state, { type: 'expire', at: end }).state.status).toBe('expired');
    const refund = apply(active, { type: 'refund', at: start });
    expect(subscriptionHasAccess(refund.state, new Date(start))).toBe(false);
    expect(apply(refund.state, { type: 'refund', at: start }).changed).toBe(false);
  });

  it('expires failed initial checkout without opening a grace period', () => {
    expect(apply(pending, { type: 'paymentFailed', at: start })).toMatchObject({
      event: 'SubscriptionExpired',
      state: { status: 'expired', graceEndsAt: null },
    });
  });

  it('honors an in-flight paid renewal after cancellation and keeps renewal canceled', () => {
    const canceled = apply(active, { type: 'cancel', at: start }).state;
    const renewed = apply(canceled, {
      type: 'paymentSucceeded',
      at: start,
      periodStart: end,
      periodEnd: addBillingPeriod(end, 'month'),
    });
    expect(renewed.state).toMatchObject({
      status: 'canceled',
      cancelAtPeriodEnd: true,
      canceledAt: start,
      currentPeriodStart: start,
    });
    expect(subscriptionHasAccess(renewed.state, new Date(start))).toBe(true);
    expect(subscriptionHasAccess(renewed.state, new Date(end))).toBe(true);
  });

  it('keeps current access when a contiguous renewal is paid before its start', () => {
    const renewed = apply(active, {
      type: 'paymentSucceeded',
      at: start,
      periodStart: end,
      periodEnd: addBillingPeriod(end, 'month'),
    });
    expect(renewed.state.currentPeriodStart).toBe(start);
    expect(subscriptionHasAccess(renewed.state, new Date(start))).toBe(true);
  });

  it('recovers grace expiry for a newer still-current paid period and ignores an elapsed period', () => {
    const expired = apply(apply(active, { type: 'paymentFailed', at: end }).state, {
      type: 'expire',
      at: '2026-02-04T00:00:00.000Z',
    }).state;
    const event = {
      type: 'paymentSucceeded',
      periodStart: end,
      periodEnd: addBillingPeriod(end, 'month'),
      at: '2026-02-05T00:00:00.000Z',
    } as const;
    expect(apply(expired, event)).toMatchObject({ state: { status: 'active' } });
    expect(apply(expired, { ...event, at: '2026-03-05T00:00:00.000Z' }).changed).toBe(false);
  });

  it('settles an upgrade within its paid period even if cancellation wins the race', () => {
    const canceled = apply(active, { type: 'cancel', at: start }).state;
    expect(apply(canceled, { type: 'upgradePaid', at: start, periodEnd: end })).toMatchObject({
      state: { status: 'canceled', cancelAtPeriodEnd: true },
      event: 'SubscriptionActivated',
    });
    expect(
      transitionSubscription(active, {
        type: 'upgradePaid',
        at: start,
        periodEnd: addBillingPeriod(end, 'month'),
      }),
    ).toEqual({ ok: false, error: 'invalid_transition' });
    expect(
      transitionSubscription(active, { type: 'upgradePaid', at: end, periodEnd: end }),
    ).toEqual({ ok: false, error: 'invalid_transition' });
  });

  it('rejects invalid periods', () => {
    expect(
      transitionSubscription(pending, {
        type: 'paymentSucceeded',
        periodStart: end,
        periodEnd: start,
        at: start,
      }),
    ).toEqual({ ok: false, error: 'invalid_period' });
  });
});

describe('integer billing arithmetic', () => {
  it('clamps month ends and leap days without advancing past the next month', () => {
    expect(addBillingPeriod('2028-01-31T12:15:00Z', 'month')).toBe('2028-02-29T12:15:00.000Z');
    expect(addBillingPeriod('2028-02-29T12:15:00Z', 'year')).toBe('2029-02-28T12:15:00.000Z');
  });
  it('charges only remaining upgrade value, rounding upward to the minor unit', () => {
    expect(proratedUpgrade(199, 499, start, end, '2026-01-16T12:00:00Z')).toBe(150);
    expect(proratedUpgrade(199, 499, start, end, '2026-01-31T23:59:59Z')).toBe(1);
    expect(proratedUpgrade(499, 199, start, end, start)).toBe(0);
    expect(proratedUpgrade(199, 499, start, end, end)).toBe(0);
    expect(
      proratedUpgrade(Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER, start, end, start),
    ).toBe(1);
    expect(() => proratedUpgrade(1.5, 499, start, end, start)).toThrow();
  });
});
