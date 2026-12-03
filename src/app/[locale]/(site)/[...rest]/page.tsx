import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { ContentRoutePage } from '@/components/features/content/ContentPage';
import { DiscussionPage } from '@/components/features/content/DiscussionPage';
import { SkeletonPage } from '@/components/features/SkeletonPage';
import { isLocale } from '@/i18n/config';
import { contentCopy } from '@/modules/public-content/copy';
import { contentSectionLabel } from '@/modules/public-content/labels';
import { resolveContentRoute } from '@/modules/public-content/paths';
import { getContentDetail } from '@/modules/public-content/service';
import { contentMetadata } from '@/modules/seo/content';
import { localizedMetadata } from '@/modules/seo/metadata';
import { resolveSkeleton, skeletonMetadata, type SkeletonParams } from '@/modules/skeleton/service';

import type { ContentSearchParams } from '@/components/features/content/ContentPage';

type Props = { params: Promise<SkeletonParams>; searchParams: Promise<ContentSearchParams> };
export async function generateMetadata({ params }: Props) {
  const value = await params;
  if (!isLocale(value.locale)) notFound();
  const route = resolveContentRoute(value.rest);
  if (route) {
    const doc = route.slug
      ? await getContentDetail(route.collection, route.slug, value.locale)
      : null;
    if (route.slug && !doc) notFound();
    if (doc) return contentMetadata(doc);
    const metadata = await localizedMetadata({
      locale: value.locale,
      pathname: `/${value.rest.join('/')}`,
      title: contentSectionLabel(contentCopy(value.locale), route.collection),
    });
    return metadata;
  }
  if (value.rest[0] === 'community' && value.rest[1] === 't' && /^\d+-/u.test(value.rest[2] ?? ''))
    return localizedMetadata({
      locale: value.locale,
      pathname: `/${value.rest.join('/')}`,
      title: contentCopy(value.locale).discuss,
    });
  return skeletonMetadata(value);
}
export default async function PortalContentPage({ params, searchParams }: Props) {
  const value = await params;
  if (!isLocale(value.locale)) notFound();
  setRequestLocale(value.locale);
  const query = await searchParams;
  const route = resolveContentRoute(value.rest);
  if (route) return <ContentRoutePage locale={value.locale} route={route} query={query} />;
  if (
    value.rest[0] === 'community' &&
    value.rest[1] === 't' &&
    /^\d+-/u.test(value.rest[2] ?? '')
  ) {
    const id = Number(value.rest[2]?.split('-')[0]);
    const page =
      typeof query.page === 'string' && /^\d+$/u.test(query.page) ? Number(query.page) : 1;
    return <DiscussionPage locale={value.locale} id={id} page={page} />;
  }
  const { id, locale } = resolveSkeleton(value);
  return <SkeletonPage locale={locale} route={id} />;
}
