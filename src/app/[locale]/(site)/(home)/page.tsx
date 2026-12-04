import { headers } from 'next/headers';
import NextLink from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { FilmStrip, SectionShell, StatsRow } from '@/components/brand';
import { ContentCards } from '@/components/features/content/ContentCards';
import { HomeSections, HomeSectionsLoading } from '@/components/features/content/HomeSections';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { StructuredData } from '@/components/features/StructuredData';
import { WhatNext } from '@/components/features/WhatNext';
import { PortalHome } from '@/components/templates/portal-home';
import { routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { getPreferredHomeRoutes } from '@/modules/feed/viewer';
import { contentCopy } from '@/modules/public-content/copy';
import { record } from '@/modules/public-content/sanitize';
import {
  getContentList,
  getHomeFilm,
  getHomeLayout,
  getHomeReels,
  getHomeStats,
} from '@/modules/public-content/service';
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
  const copy = contentCopy(locale);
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
    const [preferredRoutes, stats, news, latestVideos, latestAlbums, film] = await Promise.all([
      getPreferredHomeRoutes(await headers()),
      getHomeStats(locale),
      getContentList('news', locale),
      getContentList('videos', locale),
      getContentList('albums', locale),
      getHomeFilm(locale),
    ]);
    content = (
      <>
        <PortalHome locale={locale} preferredRoutes={preferredRoutes} />
        <SectionShell title={copy.manifesto} surface="olive">
          <StatsRow items={stats} />
        </SectionShell>
        {film.length ? (
          <SectionShell title={copy.film}>
            <FilmStrip label={copy.film} items={film} />
          </SectionShell>
        ) : null}
        {latestVideos.docs.length || latestAlbums.docs.length ? (
          <SectionShell title={copy.latest}>
            <ContentCards
              docs={[...latestVideos.docs.slice(0, 3), ...latestAlbums.docs.slice(0, 3)]}
              locale={locale}
              copy={copy}
            />
          </SectionShell>
        ) : null}
        {news.docs.length ? (
          <SectionShell title={copy.sections.news}>
            <ContentCards docs={news.docs.slice(0, 3)} locale={locale} copy={copy} />
            <NextLink className="pill-button pill-button--outline" href={`/${locale}/news`}>
              {copy.readNews}
            </NextLink>
          </SectionShell>
        ) : null}
        {ending}
      </>
    );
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
