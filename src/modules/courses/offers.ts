import { currencies, type Currency, type Locale } from '@/i18n/config';

import { ru } from './blog-course.ru';
import { uk } from './blog-course.uk';

import type { ContentTariff, PublicContent } from '@/modules/public-content/types';

type Audience = { signedIn: boolean; enrolled: boolean; paidLevel: number; checkout: boolean };
type Amount = { amount: number; currency: Currency };
type Course = Pick<
  PublicContent,
  'locale' | 'id' | 'status' | 'nativeCheckoutEnabled' | 'minLevelDiscount'
>;

function displayPrice({ amount, currency }: Amount, locale: Locale) {
  // The artist groups roubles with dots and leaves four-digit euro amounts ungrouped.
  const value = new Intl.NumberFormat(locale, {
    minimumFractionDigits: amount % 100 ? 2 : 0,
    maximumFractionDigits: 2,
    useGrouping: currency !== 'EUR',
  })
    .formatToParts(amount / 100)
    .map((part) => (part.type === 'group' ? '.' : part.value))
    .join('');
  return value + ' ' + ({ EUR: '€', RUB: '₽', UAH: '₴' } as const)[currency];
}

function quotePath(course: Course, id: string, currency: Currency, signedIn: boolean) {
  const params = new URLSearchParams({
    kind: 'course',
    productId: String(course.id),
    currency,
    tariff: id,
  });
  const path = `/${course.locale}/checkout?${params.toString()}`;
  return signedIn ? path : `/${course.locale}/auth/login?returnTo=${encodeURIComponent(path)}`;
}

export function blogOffer(course: Course, tariff: ContentTariff, viewer: Audience) {
  const { locale } = course;
  const labels = locale === 'ru' ? ru : uk;
  const soldOut =
    course.status === 'soldOut' || tariff.status === 'soldOut' || tariff.seatsLeft === 0;
  const canBuy =
    viewer.checkout &&
    !viewer.enrolled &&
    course.nativeCheckoutEnabled &&
    course.status === 'available' &&
    tariff.status === 'available' &&
    !soldOut;
  const vip = viewer.paidLevel > 0 && viewer.paidLevel >= course.minLevelDiscount;
  const prices = currencies.flatMap((currency) => {
    const price = tariff.prices.find((row) => row.currency === currency);
    if (!price) return [];
    const amount = vip ? (price.vipAmount ?? price.amount) : price.amount;
    const monthly = tariff.installment?.prices.find((row) => row.currency === currency);
    return [
      {
        value: displayPrice({ amount, currency }, locale),
        monthly: monthly && displayPrice(monthly, locale),
        href:
          canBuy && tariff.id ? quotePath(course, tariff.id, currency, viewer.signedIn) : undefined,
      },
    ];
  });
  const kind: 'solo' | 'group' | 'personal' | undefined =
    tariff.name === labels.solo
      ? 'solo'
      : tariff.name === labels.group
        ? 'group'
        : tariff.name === labels.personal
          ? 'personal'
          : undefined;
  return {
    kind,
    limited: kind === 'group' || kind === 'personal' || tariff.seatsLeft !== undefined,
    soldOut,
    prices,
    features: tariff.features.map((feature) => ({
      ...feature,
      months: feature.text === labels.access[0] ? tariff.accessAfterSeasonMonths : undefined,
    })),
  };
}
