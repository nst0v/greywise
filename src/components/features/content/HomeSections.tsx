import { ListSkeleton } from '@/components/ui/page-skeleton';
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
  const [stats, posts, film, featuredReels] = await Promise.all([
    needs('statsRow') ? getHomeStats(locale) : undefined,
    needs('episodeCarousel') ? getContentList('posts', locale) : undefined,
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
        latestItems={posts?.docs.slice(0, 6) ?? []}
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
      <ListSkeleton variant="gallery" label={label} />
    </div>
  );
}
