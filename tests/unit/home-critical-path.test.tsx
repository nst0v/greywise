import { Suspense } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reads = vi.hoisted(() => ({
  getHomeLayout: vi.fn(),
  getHomeReels: vi.fn(),
  getHomeStats: vi.fn(),
  getContentList: vi.fn(),
  getHomeFilm: vi.fn(),
  preferences: vi.fn(),
}));
vi.mock('@/modules/public-content/service', () => reads);
vi.mock('@/modules/feed/viewer', () => ({ getPreferredHomeRoutes: reads.preferences }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async () => (key: string) => key,
}));
vi.mock('@/modules/seo/metadata', () => ({ localizedMetadata: vi.fn(), pageJsonLd: () => '{}' }));
vi.mock('@/components/features/content/CoursePlans', () => ({ CoursePlans: () => null }));

import HomePage from '@/app/[locale]/(site)/(home)/page';
import { HomeSections, HomeSectionsLoading } from '@/components/features/content/HomeSections';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { BlogHome } from '@/components/features/feed/BlogHome';

const hero = { blockType: 'hero', title: 'Тиха кімната' };
const manifesto = { blockType: 'manifesto', title: 'Поруч', text: 'Тут є музика.' };
const stats = { blockType: 'statsRow', title: 'Учасники' };
const homeScope = 'pages:home';
const loadingLabel = 'Зачекаймо';

beforeEach(() => {
  vi.resetAllMocks();
  reads.getHomeLayout.mockResolvedValue([]);
  reads.getHomeReels.mockResolvedValue([]);
  reads.getHomeStats.mockResolvedValue([]);
  reads.getHomeFilm.mockResolvedValue([]);
  reads.getContentList.mockResolvedValue({ docs: [] });
  reads.preferences.mockResolvedValue(['music']);
});

describe('homepage critical path', () => {
  it('returns the first CMS hero before any below-fold reads, preserving the remaining block order', async () => {
    reads.getHomeLayout.mockResolvedValue([hero, manifesto, stats]);
    reads.getHomeStats.mockReturnValue(new Promise(() => undefined));
    const page = await HomePage({ params: Promise.resolve({ locale: 'uk' }) });
    expect(reads.getHomeReels).toHaveBeenCalledExactlyOnceWith('uk');
    expect(reads.getHomeStats).not.toHaveBeenCalled();
    expect(reads.getContentList).not.toHaveBeenCalled();
    expect(reads.getHomeFilm).not.toHaveBeenCalled();
    expect(reads.preferences).not.toHaveBeenCalled();
    expect(page).toMatchObject({
      props: {
        children: [
          {
            props: {
              children: [
                { type: PageBlocks, props: { blocks: [hero] } },
                {
                  type: Suspense,
                  props: {
                    children: {
                      type: HomeSections,
                      props: { blocks: [manifesto, stats], headingLevel: 2 },
                    },
                  },
                },
              ],
            },
          },
          expect.anything(),
        ],
      },
    });
  });

  it('never moves a CMS hero ahead of an earlier authored block', async () => {
    reads.getHomeLayout.mockResolvedValue([manifesto, hero]);
    const page = await HomePage({ params: Promise.resolve({ locale: 'ru' }) });
    expect(page).toMatchObject({
      props: {
        children: [
          {
            props: {
              children: [
                null,
                {
                  type: Suspense,
                  props: {
                    children: {
                      type: HomeSections,
                      props: { blocks: [manifesto, hero], headingLevel: 1 },
                    },
                  },
                },
              ],
            },
          },
          expect.anything(),
        ],
      },
    });
  });

  it('queries only the data used by CMS continuation blocks and never unused news', async () => {
    await HomeSections({
      blocks: [manifesto, stats],
      locale: 'uk',
      reels: Promise.resolve([]),
      headingLevel: 2,
      children: null,
    });
    expect(reads.getHomeStats).toHaveBeenCalledExactlyOnceWith('uk');
    expect(reads.getContentList).not.toHaveBeenCalled();
    expect(reads.getHomeFilm).not.toHaveBeenCalled();
    await HomeSections({
      blocks: [{ blockType: 'episodeCarousel' }, { blockType: 'filmStrip' }],
      locale: 'ru',
      reels: Promise.resolve([]),
      headingLevel: 2,
      children: null,
    });
    expect(reads.getContentList).toHaveBeenCalledExactlyOnceWith('posts', 'ru');
    expect(reads.getHomeFilm).toHaveBeenCalledExactlyOnceWith('ru');
  });

  it('uses the blog feed for an empty layout without waiting for news, video or album requests', async () => {
    const page = await HomePage({ params: Promise.resolve({ locale: 'ru' }) });
    expect(page).toMatchObject({
      props: { children: [{ type: BlogHome, props: { locale: 'ru' } }, expect.anything()] },
    });
    expect(reads.preferences).not.toHaveBeenCalled();
    expect(reads.getContentList).not.toHaveBeenCalled();
    expect(reads.getHomeReels).not.toHaveBeenCalled();
  });

  it('reserves a viewport below the opening and keeps continuation heroes below H1', () => {
    expect(renderToStaticMarkup(<HomeSectionsLoading label={loadingLabel} />)).toContain(
      'min-height:100svh',
    );
    const html = renderToStaticMarkup(
      <PageBlocks locale="uk" contentScope={homeScope} headingLevel={2} blocks={[hero, hero]} />,
    );
    expect(html).not.toContain('<h1');
    expect(html.match(/<h2\b/gu)).toHaveLength(2);
  });
});
