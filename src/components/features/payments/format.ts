import type { Currency, Locale } from '@/i18n/config';

export const formatMoney = (amount: number, currency: Currency, locale: Locale) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' }).format(
    amount / 100,
  );

export const formatPaymentDate = (value: string, locale: Locale, timezone: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: timezone }).format(
    new Date(value),
  );
