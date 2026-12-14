import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import styles from '@/components/features/auth/auth.module.css';
import { OnboardingForm } from '@/components/features/auth/onboarding-form';
import { portal } from '@/config/portal';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { AccountError, getConsentVersions } from '@/modules/account/service';
import { AuthError, requireUser } from '@/modules/auth/guards';

export const metadata = { robots: { index: false, follow: false } };

export default async function OnboardingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const { user, payload } = await requireUser(new Headers(await headers())).catch(
    (error: unknown) => {
      if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
      throw error;
    },
  );
  if (user.onboardingCompletedAt || user.emailLoginEnabled) redirect(`/${locale}/account`);
  const auth = await loadNamespace(locale, 'auth');
  const versions = await getConsentVersions(payload, locale).catch((error: unknown) => {
    if (error instanceof AccountError && error.code === 'unavailable') return null;
    throw error;
  });
  if (!versions) redirect(`/${locale}/account`);
  return (
    <NextIntlClientProvider messages={{ auth }}>
      <main className={styles.page} id="main-content">
        <OnboardingForm
          locale={locale}
          minAge={portal.minAge}
          adultAge={portal.adultAge}
          versions={versions}
        />
      </main>
    </NextIntlClientProvider>
  );
}
