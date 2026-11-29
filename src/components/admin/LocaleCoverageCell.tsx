'use client';

import { useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';

import { getAdminMessages } from '@/i18n/admin';
import { defaultLocale, isLocale, localeConfig, locales } from '@/i18n/config';

export function LocaleCoverageCell({ cellData }: { cellData?: unknown }) {
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const messages = getAdminMessages(locale);
  const t = createTranslator({ locale, messages });
  const available = Array.isArray(cellData) ? cellData : [];
  const missing = locales.filter((language) => !available.includes(language));
  return (
    <span>
      {missing.map((language) => (
        <span className="pill pill--style-warning" key={language}>
          {t('localization.missingLocale', { locale: localeConfig[language].short })}
        </span>
      ))}
    </span>
  );
}
