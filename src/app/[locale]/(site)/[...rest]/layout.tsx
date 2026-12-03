import { notFound } from 'next/navigation';

import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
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
  return children;
}
