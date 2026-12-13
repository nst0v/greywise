import { LifeBuoy, ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { PageLink as NextLink } from '@/components/ui/page-link';

import type { Locale } from '@/i18n/config';

export async function SafetyLink({ locale, account }: { locale: Locale; account: boolean }) {
  const t = await getTranslations({ locale, namespace: 'safety' });
  return (
    <nav className="safety-links" aria-label={t('title')}>
      <NextLink href={`/${locale}/help`}>
        <LifeBuoy aria-hidden size={18} strokeWidth={1.6} />
        <span className="hover-underline">{t('help')}</span>
      </NextLink>
      {account && (
        <NextLink href={`/${locale}/account/safety`}>
          <ShieldCheck aria-hidden size={18} strokeWidth={1.6} />
          <span className="hover-underline">{t('center')}</span>
        </NextLink>
      )}
    </nav>
  );
}
