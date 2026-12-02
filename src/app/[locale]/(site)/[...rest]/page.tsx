import { setRequestLocale } from 'next-intl/server';

import { SkeletonPage } from '@/components/features/SkeletonPage';
import { resolveSkeleton, skeletonMetadata, type SkeletonParams } from '@/modules/skeleton/service';

export async function generateMetadata({ params }: { params: Promise<SkeletonParams> }) {
  return skeletonMetadata(await params);
}

export default async function PortalSkeletonPage({ params }: { params: Promise<SkeletonParams> }) {
  const { id, locale } = resolveSkeleton(await params);
  setRequestLocale(locale);
  return <SkeletonPage locale={locale} route={id} />;
}
