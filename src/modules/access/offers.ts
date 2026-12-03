import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';

import { localeConfig } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';

import type { Currency, Locale } from '@/i18n/config';

type OfferPlan = { level: number; prices?: { currency: Currency; amount: number }[] | null };
export function cheapestEligibleOffer(
  plans: OfferPlan[],
  currency: Currency,
  minLevel: number,
): number | undefined {
  const amounts = plans
    .filter((plan) => plan.level >= minLevel)
    .flatMap((plan) =>
      (plan.prices ?? [])
        .filter((price) => price.currency === currency)
        .map((price) => price.amount),
    );
  return amounts.length ? Math.min(...amounts) : undefined;
}
const activeOffers = cache(async (locale: Locale) => {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: new Headers(await headers()) });
  const currency = user?.currency ?? localeConfig[locale].currency;
  const plans: OfferPlan[] = [];
  let page = 1,
    hasNext = true;
  while (hasNext) {
    const result = await payload.find({
      collection: 'plans',
      overrideAccess: false,
      depth: 0,
      locale,
      page,
      limit: 100,
      where: { isActive: { equals: true } },
      select: { prices: true, level: true },
    });
    plans.push(...result.docs);
    hasNext = result.hasNextPage;
    page += 1;
  }
  return { currency, plans };
});
export async function getVipOffer(locale: Locale, minLevel: number) {
  const { currency, plans } = await activeOffers(locale);
  return { currency, amount: cheapestEligibleOffer(plans, currency, minLevel) };
}
