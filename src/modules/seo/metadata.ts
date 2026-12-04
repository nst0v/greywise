import 'server-only';

import { getTranslations } from 'next-intl/server';

import { defaultLocale, localeConfig, locales, type Locale } from '@/i18n/config';
import { getPathname } from '@/i18n/navigation';
import { env } from '@/lib/env';
import { getSiteSettings } from '@/modules/settings/service';

import { shareType } from './share-type';
import { staticPageCopy } from './static-copy';

import type { Metadata } from 'next';

export type LocalePaths = Partial<Record<Locale, string>>;

export function localizedUrl(locale: Locale, pathname: string) {
  return new URL(getPathname({ locale, href: pathname }), env.NEXT_PUBLIC_SITE_URL).toString();
}

export function languageAlternates(pathname: string, alternates?: LocalePaths) {
  const languages: Record<string, string> = {};
  for (const locale of locales) {
    const path = alternates ? alternates[locale] : pathname;
    if (path) languages[localeConfig[locale].hreflang] = localizedUrl(locale, path);
  }
  const defaultLanguage = alternates
    ? (locales.find((locale) => locale === defaultLocale && alternates[locale]) ??
      locales.find((locale) => alternates[locale]) ??
      defaultLocale)
    : defaultLocale;
  const defaultPath = alternates?.[defaultLanguage] ?? pathname;
  languages['x-default'] = localizedUrl(defaultLanguage, defaultPath);
  return languages;
}

export async function localizedMetadata({
  locale,
  pathname,
  title,
  description,
  alternates,
}: {
  locale: Locale;
  pathname: string;
  title?: string;
  description?: string;
  alternates?: LocalePaths;
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: 'site' });
  const settings = await getSiteSettings(locale);
  const page = await staticPageCopy(locale, pathname);
  const homeTitle = pathname === '/' ? settings.siteTitle : undefined;
  const homeDescription = pathname === '/' ? settings.siteDescription : undefined;
  const resolvedTitle = homeTitle || (title ?? page?.title ?? t('title'));
  const resolvedDescription =
    homeDescription ||
    (page?.description ?? description ?? (settings.siteDescription || t('description')));
  const canonical = localizedUrl(locale, pathname);
  const shareImage = localizedUrl(locale, `/share/${shareType(pathname)}`);
  return {
    metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
    title: resolvedTitle,
    description: resolvedDescription,
    manifest: `/manifest.webmanifest?locale=${locale}`,
    applicationName: t('name'),
    appleWebApp: { capable: true, title: t('name'), statusBarStyle: 'default' },
    icons: { icon: '/favicon.ico', apple: '/icons/apple-touch-icon.png' },
    twitter: {
      card: 'summary_large_image',
      title: resolvedTitle,
      description: resolvedDescription,
      images: [shareImage],
    },
    alternates: { canonical, languages: languageAlternates(pathname, alternates) },
    openGraph: {
      type: 'website',
      title: homeTitle || page?.title || resolvedTitle,
      description: resolvedDescription,
      url: canonical,
      locale: localeConfig[locale].og,
      alternateLocale: locales
        .filter((candidate) => candidate !== locale)
        .map((candidate) => localeConfig[candidate].og),
      siteName: t('name'),
      images: [{ url: shareImage, width: 1200, height: 630, alt: resolvedTitle }],
    },
    robots: { index: true, follow: true },
  };
}

export function pageJsonLd({
  locale,
  inLanguage = locale,
  pathname,
  title,
  description,
  schema = 'WebPage',
}: {
  locale: Locale;
  inLanguage?: Locale;
  schema?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ProfilePage';
  pathname: string;
  title: string;
  description: string;
}) {
  // Escaping '<' prevents editorial text from closing a script element.
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': schema,
    url: localizedUrl(locale, pathname),
    name: title,
    description,
    inLanguage,
  }).replace(/</gu, '\\u003c');
}
