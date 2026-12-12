import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PollPage } from '@/components/features/polls/PollPage';
import { isLocale } from '@/i18n/config';
import { pollIdSchema } from '@/modules/polls/model';
import { localizedMetadata } from '@/modules/seo/metadata';

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !pollIdSchema.safeParse(id).success) notFound();
  const t = await getTranslations({ locale, namespace: 'polls' });
  return localizedMetadata({
    locale,
    pathname: `/polls/${id}`,
    title: t('title'),
    description: t('description'),
  });
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  const parsed = pollIdSchema.safeParse(id);
  if (!isLocale(locale) || !parsed.success) notFound();
  return <PollPage locale={locale} id={parsed.data} />;
}
