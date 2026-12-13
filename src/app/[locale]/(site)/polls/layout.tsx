import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';

import { DocumentBoundary } from '@/components/ui/document-boundary';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';

import type { ReactNode } from 'react';

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isEnabled('polls') || !isLocale(locale)) notFound();
  const polls = await loadNamespace(locale, 'polls');
  return (
    <NextIntlClientProvider locale={locale} messages={{ polls }}>
      <DocumentBoundary>{children}</DocumentBoundary>
    </NextIntlClientProvider>
  );
}
