import { headers } from 'next/headers';

import { LocaleAlternatesRoot } from '@/components/features/LocaleAlternatesProvider';
import { SiteFooter } from '@/components/ui/site-footer';
import { SiteHeader } from '@/components/ui/site-header';
import { isLocale } from '@/i18n/config';
import { getPublicPage } from '@/modules/content/service';
import { decodePathSegment } from '@/modules/i18n/path';

import type { ReactNode } from 'react';

export default async function SiteTemplate({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get('x-site-pathname') ?? '';
  const [, locale, section, encodedSlug] = pathname.split('/');
  const slug = encodedSlug ? decodePathSegment(encodedSlug) : null;
  const document =
    locale && isLocale(locale) && section === 'pages' && slug
      ? await getPublicPage(slug, locale)
      : null;
  return (
    <LocaleAlternatesRoot alternates={document?.alternates}>
      <div className="site-shell">
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </LocaleAlternatesRoot>
  );
}
