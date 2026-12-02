import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { WhatNext } from '@/components/features/WhatNext';
import { PortalHome } from '@/components/templates/portal-home';
import { routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return localizedMetadata({ locale, pathname: routePath('home', locale) });
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <main id="main-content">
      <PortalHome locale={locale} />
      <div className="section-shell surface-ink">
        <div className="section-shell__inner">
          <WhatNext current="home" locale={locale} />
        </div>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: pageJsonLd({
            locale,
            pathname: '/',
            title: t('home.title'),
            description: t('home.description'),
          }),
        }}
      />
    </main>
  );
}
