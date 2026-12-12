import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PollPage } from '@/components/features/polls/PollPage';
import { isLocale } from '@/i18n/config';
import { pageSchema } from '@/modules/polls/model';
import { localizedMetadata } from '@/modules/seo/metadata';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'polls' });
  return localizedMetadata({
    locale,
    pathname: '/polls',
    title: t('title'),
    description: t('description'),
  });
}

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <PollPage locale={locale} page={pageSchema.parse((await searchParams).page)} />;
}
