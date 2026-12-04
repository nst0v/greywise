'use client';

import { useTranslations } from 'next-intl';

import { Select } from '@/components/ui/overlays';

import type { Currency, Locale } from '@/i18n/config';

export function LocalePreferences({
  locale,
  currency,
  onLocale,
  onCurrency,
}: {
  locale: Locale;
  currency: Currency;
  onLocale: (value: Locale) => void;
  onCurrency: (value: Currency) => void;
}) {
  const t = useTranslations('auth');
  const languages = [
    { value: 'ru', label: t('languageRu') },
    { value: 'uk', label: t('languageUk') },
  ];
  const currencies = [
    { value: 'RUB', label: t('currencyRub') },
    { value: 'UAH', label: t('currencyUah') },
    { value: 'EUR', label: t('currencyEur') },
  ];
  const selectLocale = (value: string) => onLocale(value === 'uk' ? 'uk' : 'ru');
  return (
    <>
      <Select label={t('language')} items={languages} value={locale} onValueChange={selectLocale} />
      <Select
        label={t('currency')}
        items={currencies}
        value={currency}
        onValueChange={(value) =>
          onCurrency(value === 'UAH' ? 'UAH' : value === 'EUR' ? 'EUR' : 'RUB')
        }
      />
    </>
  );
}
