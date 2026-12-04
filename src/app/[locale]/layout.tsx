import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';

import { MiniPlayerProvider } from '@/components/features/MiniPlayer';
import { Providers } from '@/components/providers';
import { portalFonts } from '@/config/fonts';
import { isLocale, locales } from '@/i18n/config';
import { getClientMessages, type Catalog } from '@/i18n/messages';
import { localizedMetadata } from '@/modules/seo/metadata';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/styles/globals.css';

type LayoutProps = { children: ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: Omit<LayoutProps, 'children'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return localizedMetadata({ locale, pathname: '/' });
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html className={portalFonts} lang={locale} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider messages={getClientMessages(messages as Catalog)}>
          <Providers>
            <MiniPlayerProvider>{children}</MiniPlayerProvider>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
