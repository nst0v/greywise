import { unstable_noStore as noStore } from 'next/cache';

import { isRouteIndexable, routeAlternates, routeIds, routePath } from '@/config/routes';
import { isLocale, locales } from '@/i18n/config';
import { listPublicPages } from '@/modules/content/service';
import { listContentPaths } from '@/modules/public-content/service';
import { languageAlternates, localizedUrl } from '@/modules/seo/metadata';

import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

export function generateSitemaps() {
  return locales.map((id) => ({ id }));
}

export default async function sitemap({ id }: { id: string }): Promise<MetadataRoute.Sitemap> {
  noStore();
  if (!isLocale(id)) return [];
  const staticPages = routeIds.filter(isRouteIndexable).map((route) => ({
    url: localizedUrl(id, routePath(route, id)),
    alternates: { languages: languageAlternates(routePath(route, id), routeAlternates(route)) },
  }));
  const [pages, content] = await Promise.all([listPublicPages(id), listContentPaths(id)]);
  return [
    ...staticPages,
    ...pages.map(({ page, alternates }) => ({
      url: localizedUrl(id, alternates[id]),
      lastModified: page.updatedAt,
      alternates: { languages: languageAlternates(alternates[id], alternates) },
    })),
    ...content.map(({ pathname, updatedAt }) => ({
      url: localizedUrl(id, pathname),
      lastModified: updatedAt,
    })),
  ];
}
