import 'server-only';

import { locales, type Locale } from '@/i18n/config';
import { getPathname } from '@/i18n/navigation';
import { env } from '@/lib/env';

import type { MetadataRoute } from 'next';

export function robotsPolicy(locale?: Locale): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: locale ? getPathname({ locale, href: '/' }) : '/',
      disallow: [
        '/admin',
        '/api',
        '/webhooks',
        ...locales.flatMap((locale) =>
          ['auth', 'account', 'onboarding'].map((path) => `/${locale}/${path}`),
        ),
      ],
    },
    sitemap: locale
      ? new URL(`/sitemap/${locale}.xml`, env.NEXT_PUBLIC_SITE_URL).toString()
      : locales.map((value) =>
          new URL(`/sitemap/${value}.xml`, env.NEXT_PUBLIC_SITE_URL).toString(),
        ),
    host: env.NEXT_PUBLIC_SITE_URL,
  };
}

export function localizedRobots(locale: Locale): string {
  const policy = robotsPolicy(locale);
  return [
    'User-agent: *',
    `Allow: ${getPathname({ locale, href: '/' })}`,
    'Disallow: /admin',
    'Disallow: /api',
    'Disallow: /webhooks',
    ...locales.flatMap((language) =>
      ['auth', 'account', 'onboarding'].map((path) => `Disallow: /${language}/${path}`),
    ),
    `Sitemap: ${String(policy.sitemap)}`,
    '',
  ].join('\n');
}
