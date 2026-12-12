import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { HomeSections, HomeSectionsLoading } from '@/components/features/content/HomeSections';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { BlogHome } from '@/components/features/feed/BlogHome';
import { StructuredData } from '@/components/features/StructuredData';
import { WhatNext } from '@/components/features/WhatNext';
import { routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { record } from '@/modules/public-content/sanitize';
import { getHomeLayout, getHomeReels } from '@/modules/public-content/service';
import { localizedMetadata, pageJsonLd } from '@/modules/seo/metadata';

import type { ReactNode } from 'react';

const homeScope = 'pages:home';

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
  const layout = await getHomeLayout(locale);
  const ending = (
    <div className="section-shell surface-ink">
      <div className="section-shell__inner">
        <WhatNext current="home" locale={locale} />
      </div>
    </div>
  );
  let content: ReactNode;
  if (layout.length) {
    const heroFirst = record(layout[0]).blockType === 'hero';
    const reels = layout.some((block) => record(block).blockType === 'hero')
      ? getHomeReels(locale)
      : Promise.resolve([]);
    content = (
      <>
        {heroFirst ? (
          <PageBlocks
            locale={locale}
            contentScope={homeScope}
            blocks={layout.slice(0, 1)}
            reels={await reels}
          />
        ) : null}
        <Suspense fallback={<HomeSectionsLoading label={t('loading.label')} />}>
          <HomeSections
            locale={locale}
            blocks={heroFirst ? layout.slice(1) : layout}
            reels={reels}
            headingLevel={heroFirst ? 2 : 1}
          >
            {ending}
          </HomeSections>
        </Suspense>
      </>
    );
  } else {
    content = <BlogHome locale={locale} />;
  }
  return (
    <main id="main-content">
      {content}
      <StructuredData
        json={pageJsonLd({
          locale,
          pathname: '/',
          title: t('home.title'),
          description: t('home.description'),
        })}
      />
    </main>
  );
}
