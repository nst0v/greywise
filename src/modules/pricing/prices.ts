import { createFormatter } from 'next-intl';
import { z } from 'zod';

import { currencies, localeConfig, type Currency, type Locale } from '@/i18n/config';

export const priceSchema = z.object({
  currency: z.enum(currencies),
  amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  interval: z.enum(['month', 'year']).optional(),
});
export const pricesSchema = z
  .array(priceSchema)
  .min(currencies.length)
  .superRefine((prices, context) => {
    const identifiers = new Set<string>();
    for (const [index, price] of prices.entries()) {
      const key = `${price.currency}:${price.interval ?? 'once'}`;
      if (identifiers.has(key))
        context.addIssue({ code: 'custom', path: [index], message: 'duplicate_price' });
      identifiers.add(key);
    }
    const intervals = new Set(prices.map((price) => price.interval));
    for (const interval of intervals) {
      for (const currency of currencies) {
        if (!prices.some((price) => price.currency === currency && price.interval === interval))
          context.addIssue({ code: 'custom', message: 'both_manual_currencies_required' });
      }
    }
  });
export type Price = z.infer<typeof priceSchema>;

type PriceResult =
  { ok: true; price: Price; formatted: string } | { ok: false; reason: 'price_unavailable' };

export function displayPrice({
  prices,
  locale,
  preferredCurrency,
  interval,
}: {
  prices: readonly Price[];
  locale: Locale;
  preferredCurrency?: Currency | null;
  interval?: Price['interval'];
}): PriceResult {
  const currency = preferredCurrency ?? localeConfig[locale].currency;
  const price = prices.find(
    (candidate) => candidate.currency === currency && candidate.interval === interval,
  );
  if (!price) return { ok: false, reason: 'price_unavailable' };
  const formatter = createFormatter({ locale });
  return {
    ok: true,
    price,
    formatted: formatter.number(price.amount / 100, { style: 'currency', currency }),
  };
}
