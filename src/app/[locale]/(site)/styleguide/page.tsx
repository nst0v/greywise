import { notFound, redirect } from 'next/navigation';

import { getDesignTranslator } from '@/components/templates/portal-samples';
import { isLocale } from '@/i18n/config';
import { env } from '@/lib/env';

import type { NamespacedTranslator } from '@/i18n/messages';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || env.NODE_ENV !== 'development') notFound();
  const t: NamespacedTranslator<'design'> = await getDesignTranslator(locale);
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}
export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || env.NODE_ENV !== 'development') notFound();
  redirect(`/styleguide?locale=${locale}`);
}
