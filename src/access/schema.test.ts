import { describe, expect, it, vi } from 'vitest';

import { getEntitlementLevel, hasEntitlement } from './index';

import type { PayloadRequest } from 'payload';

const request = (user: unknown, find = vi.fn().mockResolvedValue({ docs: [] })) =>
  ({ user, payload: { find } }) as unknown as PayloadRequest;

describe('schema paid entitlement boundaries', () => {
  it('selects the highest active plan with a paid period or unexpired grace', async () => {
    vi.useFakeTimers();
    const at = '2040-01-02T12:00:00.000Z';
    vi.setSystemTime(new Date(at));
    try {
      const find = vi.fn().mockResolvedValue({ docs: [{ plan: { level: 2, isActive: true } }] });
      const req = request({ id: 8, roles: ['vip'] }, find);
      expect(await getEntitlementLevel(req)).toBe(2);
      expect(find).toHaveBeenCalledWith({
        collection: 'subscriptions',
        req,
        user: req.user,
        overrideAccess: false,
        depth: 1,
        limit: 1,
        sort: '-plan.level',
        select: { plan: true },
        where: {
          and: [
            { user: { equals: 8 } },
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
                { and: [{ status: { equals: 'pastDue' } }, { graceEndsAt: { greater_than: at } }] },
              ],
            },
          ],
        },
      });
    } finally {
      vi.useRealTimers();
    }
  });
  it('does not trust a VIP role or a banned identity as proof of payment', async () => {
    expect(await hasEntitlement(request({ id: 8, roles: ['vip'] }), 1)).toBe(false);
    const find = vi.fn();
    expect(
      await getEntitlementLevel(request({ id: 8, roles: ['vip'], bannedAt: '2026-01-01' }, find)),
    ).toBe(0);
    expect(find).not.toHaveBeenCalled();
  });
});
