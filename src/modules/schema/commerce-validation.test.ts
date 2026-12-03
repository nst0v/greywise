import { describe, expect, it } from 'vitest';

import { commerceFactories } from '@/testing/factories/commerce';

import { commerceOptions } from './commerce-constants';
import { commerceWriteSchema, normalizePageViewData } from './commerce-validation';

describe('schema commerce validation', () => {
  it('accepts both languages of the complete commerce graph', () => {
    const refs = {
      users: 1,
      plans: 2,
      subscriptions: 3,
      productCategories: 4,
      products: 5,
      carts: 6,
    };
    for (const locale of ['ru', 'uk'] as const) {
      for (const [slug, factory] of Object.entries(commerceFactories))
        expect(
          commerceWriteSchema.safeParse(factory(locale, 1, refs)).success,
          `${slug} ${locale}`,
        ).toBe(true);
    }
  });

  it.each([
    { amount: 1.5 },
    { amount: -1 },
    { amount: Number.MAX_SAFE_INTEGER + 1 },
    { variants: [{ sku: 'A', stock: 1, reserved: 2 }] },
    { variants: [{ sku: 'A' }, { sku: 'A' }] },
    {
      prices: [
        { currency: 'EUR', amount: 100 },
        { currency: 'EUR', amount: 200 },
      ],
    },
    { prices: [{ currency: 'EUR', amount: 100, vipAmount: 101 }] },
    { type: 'percent', value: 101 },
    { type: 'amount', value: 500 },
    { subtotal: 100, discount: 0, shippingCost: 10, total: 100 },
    { subtotal: 100, discount: 0, shippingCost: 0, total: 100, items: [{ price: 50, qty: 1 }] },
    { startsAt: '2030-02-01T00:00:00.000Z', endsAt: '2030-01-01T00:00:00.000Z' },
    { targetPath: '//example.com' },
    { path: '/\\example.com' },
  ])('rejects invalid values and inconsistent records: %o', (data) => {
    expect(commerceWriteSchema.safeParse(data).success).toBe(false);
  });

  it('allows independent currencies and intervals without converting prices', () => {
    expect(
      commerceWriteSchema.safeParse({
        prices: [
          { currency: 'EUR', amount: 100, interval: 'month' },
          { currency: 'EUR', amount: 1000, interval: 'year' },
        ],
      }).success,
    ).toBe(true);
    expect(
      commerceWriteSchema.safeParse({ type: 'amount', value: 500, currency: 'UAH' }).success,
    ).toBe(true);
  });

  it('uses UTC days and non-null dimensions for daily aggregation', () => {
    expect(
      normalizePageViewData({ date: '2030-01-02T03:00:00+03:00', referrerHost: null }),
    ).toMatchObject({
      date: '2030-01-02T00:00:00.000Z',
      referrerHost: '',
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
    });
    expect(
      normalizePageViewData(
        { path: '/ru/music' },
        { referrerHost: 'example.invalid', utmSource: 'letter' },
      ),
    ).toMatchObject({ referrerHost: 'example.invalid', utmSource: 'letter' });
  });

  it('requires both option labels and rejects missing translations', () => {
    expect(commerceOptions(['EUR'])).toEqual([{ value: 'EUR', label: { ru: 'Евро', uk: 'Євро' } }]);
    expect(() => commerceOptions(['unknown'])).toThrow('Missing commerce option label');
  });
});
