import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { ContentRoutePage } from '@/components/features/content/ContentPage';
import { DiscussionPage } from '@/components/features/content/DiscussionPage';
import { FansPage } from '@/components/features/fans/FansPage';
import { SkeletonPage } from '@/components/features/SkeletonPage';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { listContests } from '@/modules/fan-creations/contests';
import { runFanRead } from '@/modules/fan-uploads/read';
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
  const fanPage =
    value.rest[0] === 'fans' &&
    !(value.rest[1] === 'gallery' && value.rest.length > 2) &&
    (!value.rest[1] ||
      [
        'gallery',
        'videos',
        'cam',
        'map',
        'contests',
        'mine',
        'of-the-month',
        'badges',
        'leaderboard',
      ].includes(value.rest[1]));
  const route = fanPage ? null : resolveContentRoute(value.rest);
  if (fanPage && value.rest[1] === 'videos' && /^\d+$/u.test(value.rest[2] ?? '')) {
    const result = await runFanRead('detail', { id: Number(value.rest[2]) }, new Headers()).catch(
      () => null,
    );
    if (result?.item?.status === 'approved')
      return {
        title: result.item.caption,
        openGraph: {
          images: [{ url: `/${value.locale}/fans/og/${result.item.id}`, width: 1200, height: 630 }],
        },
        alternates: { canonical: `/${value.locale}/fans/videos/${result.item.id}` },
      };
  }
  if (fanPage && value.rest[1] === 'videos' && /^\d+$/u.test(value.rest[2] ?? ''))
    return {
      title: (await getCatalog(value.locale, ['fans'])).fans.open,
      robots: { index: false, follow: false },
    };
  if (fanPage && value.rest[1] === 'contests' && value.rest[2]) {
    if (!isEnabled('fans') || !isEnabled('fanUploads') || !isEnabled('contests')) notFound();
    const contest = (await listContests(value.locale, new Headers(), 1, value.rest[2])).items[0];
    return localizedMetadata({
      locale: value.locale,
      pathname: `/${value.rest.join('/')}`,
      title: contest?.title ?? (await getCatalog(value.locale, ['fans'])).fans.contests,
    });
  }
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
  const fanPage =
    value.rest[0] === 'fans' &&
    !(value.rest[1] === 'gallery' && value.rest.length > 2) &&
    (!value.rest[1] ||
      [
        'gallery',
        'videos',
        'cam',
        'map',
        'contests',
        'mine',
        'of-the-month',
        'badges',
        'leaderboard',
      ].includes(value.rest[1]));
  const route = fanPage ? null : resolveContentRoute(value.rest);
  if (fanPage)
    return (
      <FansPage
        locale={value.locale}
        parts={value.rest.slice(1)}
        query={{
          city: typeof query.city === 'string' ? query.city : undefined,
          contest: typeof query.contest === 'string' ? query.contest : undefined,
          page: typeof query.page === 'string' ? query.page : undefined,
          period: typeof query.period === 'string' ? query.period : undefined,
        }}
      />
    );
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
