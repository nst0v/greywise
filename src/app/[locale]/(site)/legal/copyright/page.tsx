import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';

import { CopyrightForm } from '@/components/features/legal/CopyrightForm';
import { LegalDocument } from '@/components/features/legal/LegalDocument';
import { portal } from '@/config/portal';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { legalMetadata } from '@/modules/content/legal';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return legalMetadata('copyright', locale);
}
export default async function CopyrightPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const legal = await loadNamespace(locale, 'legal');
  return (
    <>
      <LegalDocument locale={locale} document="copyright" />
      <NextIntlClientProvider messages={{ legal }}>
        <CopyrightForm locale={locale} enabled={portal.legal.copyrightSubmissions} />
      </NextIntlClientProvider>
    </>
  );
}
