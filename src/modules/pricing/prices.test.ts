import { describe, expect, it } from 'vitest';

import { displayPrice, pricesSchema } from './prices';

const prices = [
  { currency: 'RUB', amount: 120000 },
  { currency: 'UAH', amount: 59000 },
  { currency: 'EUR', amount: 1299 },
] as const;

describe('manual prices', () => {
  it('requires integer minor units and both currencies', () => {
    expect(pricesSchema.safeParse(prices).success).toBe(true);
    expect(pricesSchema.safeParse([prices[0]]).success).toBe(false);
    expect(pricesSchema.safeParse([{ currency: 'RUB', amount: 1.5 }, prices[1]]).success).toBe(
      false,
    );
    expect(pricesSchema.safeParse([{ currency: 'RUB', amount: -1 }, prices[1]]).success).toBe(
      false,
    );
  });

  it('rejects duplicate prices and a missing currency for a billing interval', () => {
    expect(pricesSchema.safeParse([...prices, prices[0]]).success).toBe(false);
    expect(pricesSchema.safeParse([...prices, { ...prices[0], interval: 'month' }]).success).toBe(
      false,
    );
    expect(
      pricesSchema.safeParse(prices.map((price) => ({ ...price, interval: 'month' }))).success,
    ).toBe(true);
  });

  it('uses EUR first, then an explicit profile preference without conversion', () => {
    expect(displayPrice({ prices, locale: 'ru' })).toMatchObject({ ok: true, price: prices[2] });
    expect(displayPrice({ prices, locale: 'uk' })).toMatchObject({ ok: true, price: prices[2] });
    expect(displayPrice({ prices, locale: 'uk', preferredCurrency: 'RUB' })).toMatchObject({
      ok: true,
      price: prices[0],
    });
    expect(displayPrice({ prices: [prices[0]], locale: 'uk' })).toEqual({
      ok: false,
      reason: 'price_unavailable',
    });
    expect(displayPrice({ prices, locale: 'ru', interval: 'month' })).toEqual({
      ok: false,
      reason: 'price_unavailable',
    });
  });
});
