import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';

import { SupportBanner } from '@/components/admin/SupportBanner';
import { AnalyticsRuntime } from '@/components/features/AnalyticsRuntime';
import { BadgeRuntime } from '@/components/features/badges/BadgeRuntime';
import { DemoNotice } from '@/components/features/DemoNotice';
import { SafetyLink } from '@/components/features/safety/SafetyLink';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';

import type { ReactNode } from 'react';

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const badges = await loadNamespace(isLocale(locale) ? locale : 'ru', 'badges');
  const rewards =
    isLocale(locale) && isEnabled('fans') ? (
      <NextIntlClientProvider messages={{ badges }}>
        <BadgeRuntime locale={locale} />
      </NextIntlClientProvider>
    ) : null;
  return (
    <>
      {isLocale(locale) && <SupportBanner locale={locale} />}
      {isLocale(locale) && <DemoNotice locale={locale} />}
      {children}
      {isLocale(locale) && <AnalyticsRuntime locale={locale} />}
      {isLocale(locale) && <SafetyLink locale={locale} />}
      {rewards}
    </>
  );
}
