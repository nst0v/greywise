import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { DocumentBoundary } from '@/components/ui/document-boundary';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { listContests } from '@/modules/fan-creations/contests';
import { runFanRead } from '@/modules/fan-uploads/read';
import { resolveContentRoute } from '@/modules/public-content/paths';
import { getContentDetail } from '@/modules/public-content/service';
import { resolveSkeleton, type SkeletonParams } from '@/modules/skeleton/service';

import type { ReactNode } from 'react';

export default async function ContentLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<SkeletonParams>;
}) {
  const value = await params;
  if (!isLocale(value.locale)) notFound();
  if (
    value.rest[0] === 'fans' &&
    value.rest.length === 3 &&
    (value.rest[1] === 'videos' || value.rest[1] === 'contests')
  ) {
    if (!isEnabled('fans') || !isEnabled('fanUploads')) notFound();
    const requestHeaders = new Headers(await headers());
    if (value.rest[1] === 'videos') {
      if (!/^\d+$/u.test(value.rest[2] ?? '')) notFound();
      const detail = await runFanRead(
        'detail',
        { id: Number(value.rest[2]) },
        requestHeaders,
      ).catch(() => null);
      if (!detail?.item) notFound();
    } else {
      if (!isEnabled('contests')) notFound();
      const contests = await listContests(value.locale, requestHeaders, 1, value.rest[2]);
      if (!contests.items.length) notFound();
    }
    return <DocumentBoundary>{children}</DocumentBoundary>;
  }
  const route = resolveContentRoute(value.rest);
  if (route) {
    if (route.slug && !(await getContentDetail(route.collection, route.slug, value.locale)))
      notFound();
  } else if (!(
    isEnabled('forum') &&
    value.rest[0] === 'community' &&
    value.rest[1] === 't' &&
    /^\d+-/u.test(value.rest[2] ?? '')
  ))
    resolveSkeleton(value);
  return <DocumentBoundary>{children}</DocumentBoundary>;
}
