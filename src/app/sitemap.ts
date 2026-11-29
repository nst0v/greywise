import { isLocale, locales } from '@/i18n/config';
import { listPublicPages } from '@/modules/content/service';
import { languageAlternates, localizedUrl } from '@/modules/seo/metadata';
import { publicRoutes } from '@/modules/seo/routes';

import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

export function generateSitemaps() {
  return locales.map((id) => ({ id }));
}

export default async function sitemap({ id }: { id: string }): Promise<MetadataRoute.Sitemap> {
  if (!isLocale(id)) return [];
  const staticPages = publicRoutes.map((pathname) => ({
    url: localizedUrl(id, pathname),
    alternates: { languages: languageAlternates(pathname) },
  }));
  const pages = await listPublicPages(id);
  return [
    ...staticPages,
    ...pages.map(({ page, alternates }) => ({
      url: localizedUrl(id, alternates[id]),
      lastModified: page.updatedAt,
      alternates: { languages: languageAlternates(alternates[id], alternates) },
    })),
  ];
}
