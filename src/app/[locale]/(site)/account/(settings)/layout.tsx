import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { AccountSettings } from '@/components/features/auth/account-settings';
import styles from '@/components/features/auth/account.module.css';
import { PersistentDocumentBoundary } from '@/components/ui/document-boundary';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { getAccountSettings } from '@/modules/account/profile';
import { AuthError } from '@/modules/auth/guards';

import type { ReactNode } from 'react';

export const metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>;
  children: ReactNode;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !isEnabled('account')) notFound();
  setRequestLocale(locale);
  const request = new Headers(await headers());
  const [settings, auth, safety, badges, payments] = await Promise.all([
    getAccountSettings(request, locale).catch((error: unknown) => {
      if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
      throw error;
    }),
    loadNamespace(locale, 'auth'),
    loadNamespace(locale, 'safety'),
    loadNamespace(locale, 'badges'),
    loadNamespace(locale, 'payments'),
  ]);
  return (
    <PersistentDocumentBoundary>
      <NextIntlClientProvider messages={{ auth, safety, badges, payments }}>
        <main className={styles.page} id="main-content">
          <AccountSettings locale={locale} settings={settings} key={settings.user.id}>
            {children}
          </AccountSettings>
        </main>
      </NextIntlClientProvider>
    </PersistentDocumentBoundary>
  );
}
