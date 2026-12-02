import 'server-only';

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { resolveRoute, routeAlternates, routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { localizedMetadata } from '@/modules/seo/metadata';

import { getRouteLabels } from './labels';

export type SkeletonParams = { locale: string; rest: string[] };

export function resolveSkeleton({ locale, rest }: SkeletonParams) {
  if (!isLocale(locale)) notFound();
  const id = resolveRoute(`/${rest.join('/')}`, locale);
  if (!id) notFound();
  return { id, locale };
}

export async function skeletonMetadata(params: SkeletonParams) {
  const { id, locale } = resolveSkeleton(params);
  const labels = await getRouteLabels(locale);
  const t = await getTranslations({ locale, namespace: 'skeleton' });
  return localizedMetadata({
    locale,
    pathname: routePath(id, locale),
    alternates: routeAlternates(id),
    title: labels[id],
    description: t('description', { section: labels[id] }),
  });
}
