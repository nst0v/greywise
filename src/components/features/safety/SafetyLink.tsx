import NextLink from 'next/link';
import { getTranslations } from 'next-intl/server';

import type { Locale } from '@/i18n/config';

export async function SafetyLink({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'safety' });
  return (
    <nav className="content-actions safety-links" aria-label={t('title')}>
      <NextLink className="pill-button pill-button--outline" href={`/${locale}/help`}>
        {t('help')}
      </NextLink>
      <NextLink className="pill-button pill-button--outline" href={`/${locale}/account/safety`}>
        {t('center')}
      </NextLink>
    </nav>
  );
}
