import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), find: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: async () => mocks }));

import { cheapestEligibleOffer, getVipOffer } from './offers';

beforeEach(() => {
  mocks.auth.mockReset();
  mocks.find.mockReset();
});
describe('VIP offer matching', () => {
  const plans = [
    { level: 1, prices: [{ currency: 'RUB' as const, amount: 50000 }] },
    {
      level: 2,
      prices: [
        { currency: 'UAH' as const, amount: 12000 },
        { currency: 'RUB' as const, amount: 70000 },
      ],
    },
  ];
  it('chooses the cheapest plan that grants the required level in the exact currency', () => {
    expect(cheapestEligibleOffer(plans, 'RUB', 1)).toBe(50000);
    expect(cheapestEligibleOffer(plans, 'RUB', 2)).toBe(70000);
    expect(cheapestEligibleOffer(plans, 'UAH', 1)).toBe(12000);
  });
  it('does not convert currencies or invent an unavailable price', () => {
    expect(cheapestEligibleOffer(plans, 'EUR', 1)).toBeUndefined();
    expect(cheapestEligibleOffer(plans, 'RUB', 3)).toBeUndefined();
    expect(cheapestEligibleOffer([{ level: 1 }], 'RUB', 1)).toBeUndefined();
  });
  it('respects the current profile currency and considers every page of active offers', async () => {
    mocks.auth.mockResolvedValue({ user: { currency: 'UAH' } });
    mocks.find
      .mockResolvedValueOnce({ docs: [plans[0]], hasNextPage: true })
      .mockResolvedValueOnce({ docs: [plans[1]], hasNextPage: false });
    expect(await getVipOffer('ru', 1)).toEqual({ currency: 'UAH', amount: 12000 });
    expect(mocks.find).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        page: 2,
        overrideAccess: false,
        select: { prices: true, level: true },
      }),
    );
  });
  it('uses the locale currency for guests', async () => {
    mocks.auth.mockResolvedValue({ user: null });
    mocks.find.mockResolvedValue({ docs: plans, hasNextPage: false });
    expect(await getVipOffer('ru', 1)).toEqual({ currency: 'RUB', amount: 50000 });
  });
});
