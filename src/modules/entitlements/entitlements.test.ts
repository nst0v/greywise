import { describe, expect, it, vi } from 'vitest';

import { entitlementIdentity, entitledSubscriptions, subscriptionHasAccess } from './policy';

import { can, getLevel, hasCourse } from './index';

import type { Subscription } from '@/payload-types';
import type { PayloadRequest } from 'payload';

const now = new Date('2026-02-01T00:00:00.000Z');
const user = { id: 8, roles: ['fan'] };
const request = (identity: unknown, find = vi.fn().mockResolvedValue({ docs: [], totalDocs: 0 })) =>
  ({ user: identity, context: {}, payload: { find } }) as unknown as PayloadRequest;

it('never accepts a role label as paid access and validates the requested level', async () => {
  expect(await getLevel(request({ ...user, roles: ['vip'] }))).toBe(0);
  expect(await can(request(user), NaN)).toBe(false);
  expect(await can(request(user), -1)).toBe(false);
  expect(await can(request(user), 1.5)).toBe(false);
  for (const identity of [
    null,
    { ...user, bannedAt: now.toISOString() },
    { ...user, deletedAt: now.toISOString() },
    { ...user, anonymizedAt: now.toISOString() },
    { ...user, roles: [] },
  ]) {
    const req = request(identity);
    expect(await getLevel(req)).toBe(0);
    expect(await hasCourse(req, 2)).toBe(false);
    expect(req.payload.find).not.toHaveBeenCalled();
  }
});

it('reads the highest current paid plan with owner access and shared temporal constraints', async () => {
  const find = vi.fn().mockResolvedValue({ docs: [{ plan: { level: 3, isActive: true } }] });
  const req = request(user, find);
  expect(await getLevel(req, now)).toBe(3);
  expect(find).toHaveBeenCalledWith(
    expect.objectContaining({
      collection: 'subscriptions',
      overrideAccess: false,
      user,
      where: entitledSubscriptions(8, now),
      sort: '-plan.level',
      limit: 1,
    }),
  );
  find.mockResolvedValue({ docs: [{ plan: { level: 9, isActive: false } }] });
  expect(await getLevel(req, now)).toBe(0);
});

it('checks course ownership independently from VIP and shares one bounded request query', async () => {
  const find = vi.fn().mockResolvedValue({ docs: [], totalDocs: 1 });
  const req = request(user, find);
  expect(await Promise.all([hasCourse(req, 15), hasCourse(req, 15)])).toEqual([true, true]);
  expect(find).toHaveBeenCalledTimes(1);
  expect(find).toHaveBeenCalledWith(
    expect.objectContaining({
      collection: 'courseEnrollments',
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: expect.objectContaining({
        and: expect.arrayContaining([{ user: { equals: 8 } }, { course: { equals: 15 } }]),
      }),
    }),
  );
});

describe('entitlement temporal policy', () => {
  const subscription = {
    status: 'active',
    currentPeriodStart: '2026-01-01T00:00:00Z',
    currentPeriodEnd: now.toISOString(),
    graceEndsAt: '2026-02-04T00:00:00Z',
  } satisfies Pick<
    Subscription,
    'status' | 'currentPeriodStart' | 'currentPeriodEnd' | 'graceEndsAt'
  >;
  it('handles active, canceled and past-due boundaries without treating pending/expired as access', () => {
    expect(subscriptionHasAccess(subscription, new Date(now.getTime() - 1))).toBe(true);
    expect(subscriptionHasAccess(subscription, now)).toBe(false);
    expect(
      subscriptionHasAccess({ ...subscription, status: 'canceled' }, new Date(now.getTime() - 1)),
    ).toBe(true);
    expect(subscriptionHasAccess({ ...subscription, status: 'pastDue' }, now)).toBe(true);
    expect(
      subscriptionHasAccess(
        { ...subscription, status: 'pastDue' },
        new Date('2026-02-04T00:00:00Z'),
      ),
    ).toBe(false);
    expect(
      subscriptionHasAccess({ ...subscription, status: 'pending' }, new Date(now.getTime() - 1)),
    ).toBe(false);
    expect(
      subscriptionHasAccess({ ...subscription, status: 'expired' }, new Date(now.getTime() - 1)),
    ).toBe(false);
    expect(subscriptionHasAccess({ ...subscription, currentPeriodStart: 'invalid' }, now)).toBe(
      false,
    );
    expect(entitlementIdentity({ ...user, anonymizedAt: now.toISOString() })).toBe(null);
  });
});
