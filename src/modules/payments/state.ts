import type { Subscription } from '@/payload-types';

export type SubscriptionState = Pick<
  Subscription,
  | 'status'
  | 'currentPeriodStart'
  | 'currentPeriodEnd'
  | 'graceEndsAt'
  | 'cancelAtPeriodEnd'
  | 'canceledAt'
>;
export type SubscriptionTransition =
  | { type: 'paymentSucceeded'; at: string; periodStart: string; periodEnd: string }
  | { type: 'upgradePaid'; at: string; periodEnd: string }
  | { type: 'paymentFailed' | 'cancel' | 'expire' | 'refund'; at: string };
export type SubscriptionTransitionName =
  | 'SubscriptionActivated'
  | 'SubscriptionRenewed'
  | 'SubscriptionPastDue'
  | 'SubscriptionCanceled'
  | 'SubscriptionExpired';
type TransitionResult =
  | {
      ok: true;
      state: SubscriptionState;
      changed: boolean;
      event?: SubscriptionTransitionName;
    }
  | { ok: false; error: 'invalid_transition' | 'invalid_period' };

export const gracePeriodMs = 3 * 86_400_000;

export function transitionSubscription(
  current: SubscriptionState,
  input: SubscriptionTransition,
): TransitionResult {
  const at = Date.parse(input.at);
  if (!Number.isFinite(at)) return { ok: false, error: 'invalid_period' };
  const unchanged: TransitionResult = { ok: true, state: current, changed: false };
  if (input.type === 'paymentSucceeded') {
    const start = Date.parse(input.periodStart);
    const end = Date.parse(input.periodEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      return { ok: false, error: 'invalid_period' };
    if (end <= Date.parse(current.currentPeriodEnd ?? '') && current.status !== 'pending')
      return unchanged;
    if (current.status === 'expired' && end <= at) return unchanged;
    const canceled =
      current.status === 'canceled' ||
      (current.status === 'expired' && Boolean(current.canceledAt));
    const oldStart = Date.parse(current.currentPeriodStart ?? '');
    const continuousStart =
      start > at &&
      Number.isFinite(oldStart) &&
      oldStart <= at &&
      Date.parse(current.currentPeriodEnd ?? '') >= start
        ? current.currentPeriodStart
        : input.periodStart;
    return {
      ok: true,
      changed: true,
      event: ['active', 'canceled'].includes(current.status)
        ? 'SubscriptionRenewed'
        : 'SubscriptionActivated',
      state: {
        ...current,
        status: canceled ? 'canceled' : 'active',
        currentPeriodStart: continuousStart,
        currentPeriodEnd: input.periodEnd,
        graceEndsAt: null,
        cancelAtPeriodEnd: canceled,
        canceledAt: canceled ? current.canceledAt : null,
      },
    };
  }
  if (input.type === 'upgradePaid') {
    if (
      !['active', 'canceled'].includes(current.status) ||
      input.periodEnd !== current.currentPeriodEnd ||
      Date.parse(input.periodEnd) <= at
    )
      return { ok: false, error: 'invalid_transition' };
    return { ok: true, changed: true, state: current, event: 'SubscriptionActivated' };
  }
  if (input.type === 'paymentFailed') {
    if (current.status === 'pending')
      return {
        ok: true,
        changed: true,
        event: 'SubscriptionExpired',
        state: { ...current, status: 'expired', graceEndsAt: null, cancelAtPeriodEnd: true },
      };
    if (current.status !== 'active') return unchanged;
    return {
      ok: true,
      changed: true,
      event: 'SubscriptionPastDue',
      state: {
        ...current,
        status: 'pastDue',
        graceEndsAt: new Date(at + gracePeriodMs).toISOString(),
      },
    };
  }
  if (input.type === 'cancel') {
    if (['canceled', 'expired'].includes(current.status)) return unchanged;
    if (!['active', 'pastDue'].includes(current.status))
      return { ok: false, error: 'invalid_transition' };
    return {
      ok: true,
      changed: true,
      event: 'SubscriptionCanceled',
      state: {
        ...current,
        status: 'canceled',
        cancelAtPeriodEnd: true,
        canceledAt: input.at,
        graceEndsAt: null,
      },
    };
  }
  if (current.status === 'expired') return unchanged;
  if (input.type === 'expire') {
    const deadline = current.status === 'pastDue' ? current.graceEndsAt : current.currentPeriodEnd;
    if (current.status !== 'pending' && !(Date.parse(deadline ?? '') <= at)) return unchanged;
  }
  return {
    ok: true,
    changed: true,
    event: 'SubscriptionExpired',
    state: {
      ...current,
      status: 'expired',
      graceEndsAt: null,
      cancelAtPeriodEnd: true,
    },
  };
}

export function addBillingPeriod(start: string, interval: 'month' | 'year'): string {
  const date = new Date(start);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid billing date.');
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + (interval === 'month' ? 1 : 12));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}

export function proratedUpgrade(
  oldAmount: number,
  newAmount: number,
  start: string,
  end: string,
  at: string,
): number {
  const from = Date.parse(start);
  const until = Date.parse(end);
  const now = Date.parse(at);
  if (
    ![oldAmount, newAmount].every((amount) => Number.isSafeInteger(amount) && amount >= 0) ||
    ![from, until, now].every(Number.isFinite) ||
    until <= from
  )
    throw new Error('Invalid proration input.');
  if (newAmount <= oldAmount || now >= until) return 0;
  const duration = BigInt(until - from);
  const remaining = BigInt(until - Math.max(now, from));
  const numerator = BigInt(newAmount - oldAmount) * remaining;
  return Number((numerator + duration - 1n) / duration);
}
