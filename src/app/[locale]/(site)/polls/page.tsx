import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PollPage } from '@/components/features/polls/PollPage';
import { isLocale } from '@/i18n/config';
import { pageSchema } from '@/modules/polls/model';
import { pollsHref } from '@/modules/questions/paths';
import { localizedMetadata } from '@/modules/seo/metadata';
import { getSitePolicy } from '@/modules/settings/runtime';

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
  const { features } = await getSitePolicy();
  if (!features.polls) notFound();
  const page = pageSchema.parse((await searchParams).page);
  if (features.questions) redirect(pollsHref(locale, true, page));
  return <PollPage locale={locale} page={page} />;
}
