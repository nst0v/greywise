import { notFound } from 'next/navigation';

import { LegalDocument } from '@/components/features/legal/LegalDocument';
import { isLocale } from '@/i18n/config';
import { legalMetadata } from '@/modules/content/legal';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return legalMetadata('community-rules', locale);
}

export default async function RulesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <LegalDocument locale={locale} document="community-rules" />;
}
