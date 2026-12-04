import { getCommonMessages } from '@/i18n/common';

import type { Locale } from '@/i18n/config';
import type { MetadataRoute } from 'next';

export function portalManifest(
  locale: Locale,
  colors: { paper: string; ink: string },
): MetadataRoute.Manifest {
  const messages = getCommonMessages(locale);
  return {
    id: '/',
    name: messages.site.name,
    short_name: messages.site.name,
    description: messages.site.description,
    lang: locale,
    start_url: `/${locale}`,
    scope: '/',
    display: 'standalone',
    background_color: colors.paper,
    theme_color: colors.paper,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
