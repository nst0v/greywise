import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { AccountSettings } from '@/components/features/auth/account-settings';
import styles from '@/components/features/auth/account.module.css';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { getAccountSettings } from '@/modules/account/profile';
import { AuthError } from '@/modules/auth/guards';

export const metadata = { robots: { index: false, follow: false } };

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ telegramChallenge?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !isEnabled('account')) notFound();
  setRequestLocale(locale);
  const settings = await getAccountSettings(new Headers(await headers()), locale).catch(
    (error: unknown) => {
      if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
      throw error;
    },
  );
  if (!settings.user.onboardingCompletedAt) redirect(`/${locale}/onboarding`);
  const [auth, safety, { telegramChallenge }] = await Promise.all([
    loadNamespace(locale, 'auth'),
    loadNamespace(locale, 'safety'),
    searchParams,
  ]);
  return (
    <NextIntlClientProvider messages={{ auth, safety }}>
      <main className={styles.page} id="main-content">
        <AccountSettings locale={locale} settings={settings} challenge={telegramChallenge} />
      </main>
    </NextIntlClientProvider>
  );
}
