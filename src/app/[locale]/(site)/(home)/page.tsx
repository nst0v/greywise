import { headers } from 'next/headers';
import NextLink from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { FilmStrip, SectionShell, StatsRow } from '@/components/brand';
import { ContentCards } from '@/components/features/content/ContentPage';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { WhatNext } from '@/components/features/WhatNext';
import { PortalHome } from '@/components/templates/portal-home';
import { routePath } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { getPreferredHomeRoutes } from '@/modules/feed/viewer';
import { contentCopy } from '@/modules/public-content/copy';
import {
  getContentList,
  getHomeFilm,
  getHomeLayout,
  getHomeReels,
  getHomeStats,
} from '@/modules/public-content/service';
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
  const copy = contentCopy(locale);
  const [preferredRoutes, layout, stats, news, latestVideos, latestAlbums, film, reels] =
    await Promise.all([
      getPreferredHomeRoutes(await headers()),
      getHomeLayout(locale),
      getHomeStats(locale),
      getContentList('news', locale),
      getContentList('videos', locale),
      getContentList('albums', locale),
      getHomeFilm(locale),
      getHomeReels(locale),
    ]);
  return (
    <main id="main-content">
      {layout.length ? (
        <PageBlocks
          locale={locale}
          blocks={layout}
          liveStats={stats}
          latestItems={[...latestVideos.docs.slice(0, 3), ...latestAlbums.docs.slice(0, 3)]}
          filmItems={film}
          reels={reels}
        />
      ) : (
        <PortalHome locale={locale} preferredRoutes={preferredRoutes} />
      )}
      {!layout.length ? (
        <>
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
        </>
      ) : null}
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
