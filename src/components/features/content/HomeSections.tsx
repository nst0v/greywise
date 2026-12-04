import { Skeleton } from '@/components/ui/primitives';
import { record } from '@/modules/public-content/sanitize';
import { getContentList, getHomeFilm, getHomeStats } from '@/modules/public-content/service';

import { PageBlocks } from './PageBlocks';

import type { Locale } from '@/i18n/config';
import type { getHomeReels } from '@/modules/public-content/service';
import type { ReactNode } from 'react';

const homeScope = 'pages:home';

type HomeReels = Awaited<ReturnType<typeof getHomeReels>>;

export async function HomeSections({
  blocks,
  locale,
  reels,
  headingLevel,
  children,
}: {
  blocks: unknown[];
  locale: Locale;
  reels: Promise<HomeReels>;
  headingLevel: 1 | 2;
  children: ReactNode;
}) {
  const needs = (type: string) => blocks.some((block) => record(block).blockType === type);
  const [stats, videos, albums, film, featuredReels] = await Promise.all([
    needs('statsRow') ? getHomeStats(locale) : undefined,
    needs('episodeCarousel') ? getContentList('videos', locale) : undefined,
    needs('episodeCarousel') ? getContentList('albums', locale) : undefined,
    needs('filmStrip') ? getHomeFilm(locale) : [],
    reels,
  ]);
  return (
    <>
      <PageBlocks
        blocks={blocks}
        contentScope={homeScope}
        locale={locale}
        headingLevel={headingLevel}
        liveStats={stats}
        latestItems={[...(videos?.docs.slice(0, 3) ?? []), ...(albums?.docs.slice(0, 3) ?? [])]}
        filmItems={film}
        reels={featuredReels}
      />
      {children}
    </>
  );
}

export function HomeSectionsLoading({ label }: { label: string }) {
  return (
    <div className="home-content" aria-busy="true" style={{ minHeight: '100svh' }}>
      <Skeleton variant="card" label={label} />
    </div>
  );
}
