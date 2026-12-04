import { notFound } from 'next/navigation';

import { ForumPage, type ForumPageProps } from '@/components/features/forum/page';
import { isLocale } from '@/i18n/config';
import { localizedMetadata } from '@/modules/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: ForumPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return localizedMetadata({ locale, pathname: '/community' });
}

export default function Page(props: ForumPageProps) {
  return <ForumPage {...props} />;
}
