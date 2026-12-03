import { isLocale, locales } from '@/i18n/config';

import type { Locale } from '@/i18n/config';
import type { CollectionBeforeChangeHook, Field } from 'payload';

export const updateLocaleCoverage: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (!req.locale || !isLocale(req.locale)) return data;
  const original: unknown = originalDoc?.availableLocales;
  const available = new Set(
    Array.isArray(original)
      ? original.filter(
          (locale): locale is string => typeof locale === 'string' && isLocale(locale),
        )
      : [],
  );
  const text: unknown = data.title ?? data.alt;
  if (typeof text === 'string') {
    if (text.trim()) available.add(req.locale);
    else available.delete(req.locale);
  } else if (text && typeof text === 'object') {
    for (const locale of locales) {
      const value: unknown = Reflect.get(text, locale);
      if (typeof value === 'string' && value.trim()) available.add(locale);
      else if (value === null || value === '') available.delete(locale);
    }
  }
  return { ...data, availableLocales: [...available] };
};

export function localeCoverageField(labels: Record<Locale, string>): Field {
  return {
    name: 'availableLocales',
    type: 'select',
    hasMany: true,
    index: true,
    options: locales.map((value) => ({
      value,
      label:
        value === 'ru'
          ? { ru: 'Русский', uk: 'Російська' }
          : { ru: 'Украинский', uk: 'Українська' },
    })),
    label: labels,
    admin: {
      readOnly: true,
      components: { Cell: '/components/admin/LocaleCoverageCell#LocaleCoverageCell' },
    },
    access: { create: () => false, update: () => false },
  };
}
