import { z } from 'zod';

import { roles } from '@/modules/schema/constants';

import type { Subscription } from '@/payload-types';
import type { Where } from 'payload';

const identity = z.object({
  id: z.union([z.number(), z.string()]),
  roles: z.array(z.enum(roles)).min(1),
  bannedAt: z.string().nullish(),
  deletedAt: z.string().nullish(),
  anonymizedAt: z.string().nullish(),
});

export function entitlementIdentity(user: unknown) {
  const parsed = identity.safeParse(user);
  return parsed.success &&
    !parsed.data.bannedAt &&
    !parsed.data.deletedAt &&
    !parsed.data.anonymizedAt
    ? parsed.data
    : null;
}

export function entitledSubscriptions(userId: number | string, now: Date): Where {
  const at = now.toISOString();
  return {
    and: [
      { user: { equals: userId } },
      { 'plan.isActive': { equals: true } },
      { 'plan.level': { greater_than: 0 } },
      { currentPeriodStart: { less_than_equal: at } },
      {
        or: [
          {
            and: [
              { status: { in: ['active', 'canceled'] } },
              { currentPeriodEnd: { greater_than: at } },
            ],
          },
          {
            and: [{ status: { equals: 'pastDue' } }, { graceEndsAt: { greater_than: at } }],
          },
        ],
      },
    ],
  };
}

export function subscriptionHasAccess(
  subscription: Pick<
    Subscription,
    'status' | 'currentPeriodStart' | 'currentPeriodEnd' | 'graceEndsAt'
  >,
  now: Date,
): boolean {
  const start = Date.parse(subscription.currentPeriodStart ?? '');
  if (!Number.isFinite(start) || start > now.getTime()) return false;
  if (subscription.status === 'pastDue')
    return Date.parse(subscription.graceEndsAt ?? '') > now.getTime();
  return (
    ['active', 'canceled'].includes(subscription.status) &&
    Date.parse(subscription.currentPeriodEnd ?? '') > now.getTime()
  );
}
