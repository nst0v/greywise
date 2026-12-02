import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { WhatNext } from '@/components/features/WhatNext';
import { isRouteEnabled, routeIds, routeParent, routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { Link } from '@/i18n/navigation';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';
import { getRouteLabels } from '@/modules/skeleton/labels';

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
  const labels = await getRouteLabels(locale);
  const sections = routeIds.filter((id) => id !== 'home' && !routeParent(id) && isRouteEnabled(id));

  return (
    <main className="home-content" id="main-content">
      <p className="eyebrow">{t('home.eyebrow')}</p>
      <h1>{t('home.title')}</h1>
      <p className="intro">{t('home.description')}</p>
      <p className="status-label">{t('home.status')}</p>
      <nav aria-label={t('skeleton.sections')}>
        <h2>{t('skeleton.sections')}</h2>
        <ul>
          {sections.map((id) => (
            <li key={id}>
              <Link href={routePath(id, locale)}>{labels[id]}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <WhatNext current="home" locale={locale} />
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
