import { describe, expect, it, vi } from 'vitest';

import { getEntitlementLevel, hasEntitlement } from './index';

import type { PayloadRequest } from 'payload';

const request = (user: unknown, find = vi.fn().mockResolvedValue({ docs: [] })) =>
  ({ user, payload: { find } }) as unknown as PayloadRequest;

describe('schema paid entitlement boundaries', () => {
  it('requires active plan and current paid period when selecting the highest subscription', async () => {
    const find = vi.fn().mockResolvedValue({ docs: [{ plan: { level: 2, isActive: true } }] });
    const req = request({ id: 8, roles: ['vip'] }, find);
    expect(await getEntitlementLevel(req)).toBe(2);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'subscriptions',
        depth: 1,
        limit: 1,
        sort: '-plan.level',
        where: {
          and: expect.arrayContaining([
            { user: { equals: 8 } },
            { status: { equals: 'active' } },
            { 'plan.isActive': { equals: true } },
            { currentPeriodStart: { less_than_equal: expect.any(String) } },
            { currentPeriodEnd: { greater_than: expect.any(String) } },
          ]),
        },
      }),
    );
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
