import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BadgeCatalog } from '@/components/features/badges/BadgeCatalog';
import { BadgeChips } from '@/components/features/badges/BadgeChips';
import { FansPage } from '@/components/features/fans/FansPage';

import ruBadges from '../../messages/ru/badges.json';
import ukBadges from '../../messages/uk/badges.json';

const mocks = vi.hoisted(() => ({ cities: vi.fn(), events: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/features/badges/BadgePages', () => ({
  BadgesPage: () => null,
  LeaderboardPage: () => null,
}));
vi.mock('@/components/features/badges/FanHub', () => ({ FanHub: () => null }));
vi.mock('@/components/features/forum/ContentDiscussion', () => ({ ContentDiscussion: () => null }));
vi.mock('@/modules/fan-creations/contests', () => ({
  listContests: vi.fn(),
  listFanOfMonth: vi.fn(),
}));
vi.mock('@/modules/fan-creations/map', () => ({
  listFanCities: mocks.cities,
  cityUpcomingEvents: mocks.events,
}));
vi.mock('@/modules/fan-uploads/read', () => ({ runFanRead: vi.fn() }));

import type { Locale } from '@/i18n/config';
import type { FanItem } from '@/modules/fan-uploads/client';
import type { ReactNode } from 'react';

const work: FanItem = {
  id: 1,
  kind: 'image',
  source: 'upload',
  caption: 'Бумажная песня',
  status: 'approved',
  likesCount: 0,
  viewsCount: 1,
  author: { nickname: 'paper-fan' },
  imageUrl: '/fixture.jpg',
  owned: false,
  createdAt: '2026-12-01T00:00:00Z',
};

function render(children: ReactNode, client = new QueryClient()) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={{}} timeZone="UTC">
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('fan page presentation boundaries', () => {
  it('hatches only the viewer’s own likes even when two works have the same count', async () => {
    const client = new QueryClient();
    const items = [
      { ...work, likesCount: 4, liked: false },
      { ...work, id: 2, likesCount: 4, liked: true },
    ];
    client.setQueryData(['fans', 'gallery', 'new', '', '', '', false], {
      pages: [{ items, nextCursor: null }],
      pageParams: [''],
    });
    const markup = render(await FansPage({ locale: 'ru', parts: ['gallery'] }), client);
    expect(markup.match(/data-liked="(true|false)"/gu)).toEqual([
      'data-liked="false"',
      'data-liked="true"',
    ]);
  });

  it.each(['ru', 'uk'] as const)(
    'provides %s moderation copy inside the fan wall and avoids duplicate image announcements',
    async (locale) => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const client = new QueryClient();
      client.setQueryData(['fans', 'gallery', 'new', '', '', '', false], {
        pages: [{ items: [work], nextCursor: null }],
        pageParams: [''],
      });
      const page = await FansPage({ locale, parts: ['gallery'] });
      const markup = render(page, client);
      expect(markup).toContain('alt=""');
      expect(markup).toContain(`<h2>${work.caption}</h2>`);
      expect(markup).not.toContain('safety.report');
      expect(errors).not.toHaveBeenCalled();
    },
  );

  it('keeps city links accessible inside a labeled map group', async () => {
    mocks.cities.mockResolvedValue([{ id: 'kyiv', name: 'Київ', lat: 50, lng: 30, fansCount: 3 }]);
    const markup = render(await FansPage({ locale: 'uk', parts: ['map'] }));
    expect(markup).toContain('role="group"');
    expect(markup).not.toContain('role="img"');
    expect(markup).toContain('/uk/fans/gallery?city=kyiv');
    expect(markup).toContain('/uk/fans/videos?city=kyiv');
    expect(markup).toContain('href="/uk/fans"');
  });

  it('only shows events for cities that participants have made public', async () => {
    mocks.cities.mockResolvedValue([{ id: 'kyiv', name: 'Київ', lat: 50, lng: 30, fansCount: 3 }]);
    mocks.events.mockResolvedValue([{ id: 8, slug: 'fixture-show', title: 'Вечір' }]);
    const cityPage = (city: string) => FansPage({ locale: 'uk', parts: ['map'], query: { city } });
    expect(render(await cityPage('lviv'))).not.toContain('id="city"');
    expect(mocks.events).not.toHaveBeenCalled();
    const selected = render(await cityPage('kyiv'));
    expect(mocks.events).toHaveBeenCalledWith('kyiv', 'uk');
    expect(selected).toContain('aria-current="location"');
    expect(selected).toContain('/uk/events/fixture-show');
    mocks.cities.mockResolvedValue([]);
    expect(render(await cityPage('kyiv'))).not.toContain('/uk/events/');
    expect(mocks.events).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['ru', ruBadges],
    ['uk', ukBadges],
  ] as const)(
    'renders %s missing names without exposing secret badge titles',
    (locale: Locale, badges) => {
      const base = { awardId: null, rarity: 'rare' as const, locked: true, progress: null };
      const fixtures = [
        { ...base, id: 1, code: 'normal', title: '', description: '', secret: false },
        {
          ...base,
          id: 2,
          code: 'secret',
          title: 'Private title',
          description: 'Private rule',
          secret: true,
        },
      ];
      const markup = render(
        <NextIntlClientProvider locale={locale} messages={{ badges }} timeZone="UTC">
          <BadgeCatalog state={null} badges={fixtures} />
        </NextIntlClientProvider>,
      );
      expect(markup).toContain(`<h3>${badges.unnamed}</h3>`);
      expect(markup).toContain(`<h3>${badges.secret}</h3>`);
      expect(markup).not.toContain('Private title');
      expect(markup).not.toContain('Private rule');
      expect(markup).not.toContain('<h3></h3>');
    },
  );
});

it('announces named badge chips as images and omits unlabeled marks', () => {
  const badges = [
    { code: 'first-day', title: 'Перший день', rarity: 'common' as const },
    { code: 'missing-translation', title: '', rarity: 'rare' as const },
  ];
  const markup = renderToStaticMarkup(<BadgeChips badges={badges} />);
  expect(markup).toContain('role="img"');
  expect(markup).toContain('aria-label="Перший день"');
  expect(markup.match(/role="img"/gu)).toHaveLength(1);
  expect(markup).not.toContain('aria-label=""');
});
