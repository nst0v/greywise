'use client';

import { useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';

import ru from '../../../messages/ru/admin-lite.json';
import uk from '../../../messages/uk/admin-lite.json';
import { localeConfig, locales } from '../../i18n/config';

export function LocaleCoverageCell({ cellData }: { cellData?: unknown }) {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'uk' ? 'uk' : 'ru';
  const t = createTranslator({ locale, messages: locale === 'uk' ? uk : ru });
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
