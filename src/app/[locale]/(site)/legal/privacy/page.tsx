import { notFound } from 'next/navigation';

import { LegalDocument } from '@/components/features/legal/LegalDocument';
import { isLocale } from '@/i18n/config';

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <LegalDocument locale={locale} document="personal-data-consent" />;
}
