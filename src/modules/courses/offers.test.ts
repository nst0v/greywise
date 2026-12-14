import { describe, expect, it } from 'vitest';

import { postLoginDestination } from '@/modules/auth/post-return';
import { contentTariffs } from '@/modules/public-content/sanitize';

import { blogCourse } from './blog-course';
import { blogOffer } from './offers';

const course = {
  locale: 'ru',
  id: 21,
  status: 'available',
  nativeCheckoutEnabled: true,
  minLevelDiscount: 2,
} as const;
const guest = { signedIn: false, paidLevel: 0, enrolled: false, checkout: true };
const tariffs = contentTariffs(
  blogCourse('ru', [11, 12, 13]).tariffs.map((tariff, index) => ({
    ...tariff,
    id: 'plan-' + index,
  })),
);
const group = tariffs[1];
if (!group) throw new Error('Missing group tariff');

describe('blog course comparison', () => {
  it('uses the published monthly figures with no inferred term, and keeps each total separate', () => {
    const offers = tariffs.map((tariff) => blogOffer(course, tariff, guest));
    expect(offers.map((offer) => offer.prices.map((row) => row.value))).toEqual([
      ['600 €', '60.000 ₽'],
      ['800 €', '80.000 ₽'],
      ['1000 €', '100.000 ₽'],
    ]);
    expect(offers.map((offer) => offer.prices.map((row) => row.monthly))).toEqual([
      ['100 €', '10.000 ₽'],
      ['133 €', '13.333 ₽'],
      ['167 €', '16.667 ₽'],
    ]);
    expect(group.installment?.months).toBeUndefined();
    expect(offers.map((offer) => offer.features.at(-1)?.months)).toEqual([1, 3, 6]);
    expect(offers.map((offer) => offer.limited)).toEqual([false, true, true]);
    expect(offers[2]?.prices.every((price) => !price.href)).toBe(true);
  });

  it('sends guests back to the exact course, plan and currency after login', () => {
    const href = blogOffer(course, group, guest).prices[1]?.href;
    expect(href).toMatch(/^\/ru\/auth\/login\?/u);
    expect(postLoginDestination('/ru/', 'ru', new URL(href ?? '', 'http://localhost').search)).toBe(
      '/ru/checkout?kind=course&productId=21&currency=RUB&tariff=plan-1',
    );
  });

  it('keeps discounts server-derived and never passes the price in the checkout URL', () => {
    const tariff = {
      ...group,
      prices: [{ currency: 'EUR' as const, amount: 80000, vipAmount: 75050 }],
    };
    const paid = { ...guest, signedIn: true, paidLevel: 2 };
    expect(blogOffer(course, tariff, paid).prices).toEqual([
      {
        value: '750,50 €',
        monthly: '133 €',
        href: '/ru/checkout?kind=course&productId=21&currency=EUR&tariff=plan-1',
      },
    ]);
    expect(blogOffer(course, tariff, { ...paid, paidLevel: 1 }).prices[0]?.value).toBe('800 €');
  });

  it('never links a closed or unpriced tariff, a disabled checkout or a duplicate purchase', () => {
    for (const offer of [
      blogOffer(course, { ...group, seatsLeft: 0 }, guest),
      blogOffer(course, { ...group, prices: [] }, guest),
      blogOffer(course, { ...group, id: undefined }, guest),
      blogOffer({ ...course, status: 'comingSoon' }, group, guest),
      blogOffer({ ...course, nativeCheckoutEnabled: false }, group, guest),
      blogOffer(course, group, { ...guest, checkout: false }),
      blogOffer(course, group, { ...guest, signedIn: true, enrolled: true }),
    ])
      expect(offer.prices.some((price) => price.href)).toBe(false);
  });
});
