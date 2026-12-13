import { headers } from 'next/headers';

import { isStaff } from '@/access';
import { EditorialPreviewRefresh } from '@/components/features/content/EditorialPreviewRefresh';
import { LocaleAlternatesRoot } from '@/components/features/LocaleAlternatesProvider';
import { NavigationFeedback } from '@/components/ui/navigation-feedback';
import { SiteFooter } from '@/components/ui/site-footer';
import { SiteHeader } from '@/components/ui/site-header';
import { resolveRoute, routeAlternates } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { getPublicPage } from '@/modules/content/service';
import { decodePathSegment } from '@/modules/i18n/path';
import { resolveContentRoute } from '@/modules/public-content/paths';
import { getContentDetail, contentViewer } from '@/modules/public-content/service';

import type { ReactNode } from 'react';

export default async function SiteTemplate({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get('x-site-pathname') ?? '';
  const [, locale, section, encodedSlug] = pathname.split('/');
  const slug = encodedSlug ? decodePathSegment(encodedSlug) : null;
  const document =
    locale && isLocale(locale) && section === 'pages' && slug
      ? await getPublicPage(slug, locale, requestHeaders)
      : null;
  const route =
    locale && isLocale(locale)
      ? resolveRoute('/' + pathname.split('/').slice(2).join('/'), locale)
      : undefined;
  const contentRoute = resolveContentRoute(
    pathname
      .split('/')
      .slice(2)
      .map((part) => decodePathSegment(part) ?? ''),
  );
  const content =
    locale && isLocale(locale) && contentRoute?.slug
      ? await getContentDetail(contentRoute.collection, contentRoute.slug, locale)
      : null;
  const preview =
    requestHeaders.get('x-content-preview') === '1' && isStaff((await contentViewer()).user);
  return (
    <LocaleAlternatesRoot
      alternates={
        content?.alternates ?? document?.alternates ?? (route ? routeAlternates(route) : undefined)
      }
    >
      <div className="site-shell">
        {preview ? <EditorialPreviewRefresh /> : null}
        <SiteHeader />
        <NavigationFeedback />
        {children}
        <SiteFooter />
      </div>
    </LocaleAlternatesRoot>
  );
}
