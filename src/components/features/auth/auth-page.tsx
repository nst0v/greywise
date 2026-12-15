import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { getPayloadClient } from '@/lib/payload';
import { getRegistrationTerms } from '@/modules/auth/registration-terms';

import { AuthForm } from './auth-form';
import styles from './auth.module.css';

import type { AuthMode } from './auth-form';

export async function AuthPage({
  mode,
  params,
  searchParams,
}: {
  mode: AuthMode;
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; telegramChallenge?: string; error?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const { token, telegramChallenge, error } = await searchParams;
  const auth = await loadNamespace(locale, 'auth');
  const registrationTerms =
    mode === 'register' ? await getRegistrationTerms(await getPayloadClient(), locale) : undefined;
  return (
    <NextIntlClientProvider messages={{ auth }}>
      <main className={styles.page} id="main-content" data-auth={mode}>
        <AuthForm
          locale={locale}
          mode={mode}
          registrationTerms={registrationTerms}
          token={token}
          challenge={telegramChallenge}
          error={error}
        />
      </main>
    </NextIntlClientProvider>
  );
}
