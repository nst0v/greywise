import { afterEach, describe, expect, it, vi } from 'vitest';

import { locales } from '@/i18n/config';

import * as featureFlags from './features';
import {
  isRouteEnabled,
  navigationFor,
  navigationGroups,
  publicRoutePaths,
  resolveRoute,
  routeAlternates,
  routeBreadcrumbs,
  routeChildren,
  routeIds,
  routeParent,
  routePath,
  routes,
  routeSchema,
} from './routes';

import type { Feature } from './features';
import type { RouteId } from './routes';

afterEach(() => vi.restoreAllMocks());

describe('portal route registry', () => {
  it.each(locales)('gives every %s route a unique concrete reachable sample', (locale) => {
    const paths = routeIds.map((id) => routePath(id, locale));
    expect(new Set(paths).size).toBe(routeIds.length);
    expect(publicRoutePaths(locale)).toEqual(
      routeIds
        .filter(
          (id) =>
            isRouteEnabled(id) &&
            id !== 'account' &&
            id !== 'polls' &&
            !routes[id].pattern.includes('['),
        )
        .map((id) => routePath(id, locale)),
    );
    for (const path of publicRoutePaths(locale)) {
      expect(path).not.toMatch(/\/(?:preview|skoro|nezabarom|serial|zametka|notatka)(?:\/|$)/u);
    }
    for (const id of routeIds) {
      const path = routePath(id, locale);
      expect(path.startsWith('/')).toBe(true);
      expect(path).not.toMatch(/[\[\]?#]/u);
      expect(resolveRoute(path, locale)).toBe(isRouteEnabled(id) ? id : undefined);
    }
  });

  it('resolves sibling localized slugs without changing content identity', () => {
    expect(routeAlternates('track')).toEqual({
      ru: '/music/skoro/pesnya',
      uk: '/music/nezabarom/pisnia',
    });
    expect(resolveRoute('/music/skoro/pesnya', 'uk')).toBeUndefined();
    expect(resolveRoute('/music/nezabarom/pisnia', 'ru')).toBeUndefined();
    expect(resolveRoute('/music/nezabarom/pisnia', 'uk')).toBe('track');
  });

  it.each([
    '/fans/no-such-fan',
    '/fans/videos/not-published',
    '/fans/map/nobody',
    '/journal/not-published',
    '/shop/not-published',
    '/community/t/not-published',
    '/music/skoro/not-published',
    '/learn/serial/not-published',
    '/search/extra',
    '//music',
  ])('does not fabricate a record for %s', (path) => {
    for (const locale of locales) expect(resolveRoute(path, locale)).toBeUndefined();
  });

  it('keeps named fan sections distinct from the profile slot', () => {
    expect(resolveRoute('/fans/videos', 'ru')).toBe('fanVideos');
    expect(resolveRoute('/fans/map', 'ru')).toBe('cityMap');
    expect(resolveRoute('/fans/of-the-month', 'ru')).toBe('fanOfMonth');
    expect(resolveRoute('/fans/preview-fan', 'ru')).toBe('fanProfile');
  });

  it('builds root-to-detail breadcrumbs and valid parent/child relations', () => {
    expect(routeBreadcrumbs('home')).toEqual(['home']);
    expect(routeBreadcrumbs('track')).toEqual(['home', 'music', 'album', 'track']);
    expect(routeBreadcrumbs('product')).toEqual(['home', 'shop', 'shopCategory', 'product']);
    expect(routeBreadcrumbs('privacy')).toEqual(['home', 'privacy']);
    for (const id of routeIds) {
      const breadcrumbs = routeBreadcrumbs(id);
      expect(new Set(breadcrumbs).size).toBe(breadcrumbs.length);
      expect(breadcrumbs.length - 1).toBeLessThanOrEqual(3);
      expect(breadcrumbs.at(-1)).toBe(id);
      const parent = routeParent(id);
      if (parent) {
        expect(routeIds).toContain(parent);
        if (isRouteEnabled(id)) expect(routeChildren(parent)).toContain(id);
      }
    }
  });

  it('links directly to the fan club and keeps the shop in the mobile menu', () => {
    const { desktop, more, mobile, sheet } = navigationGroups;
    expect(mobile).toEqual(['home', 'community', 'questions', 'fans']);
    expect(desktop).toEqual(['home', 'community', 'questions', 'shop', 'fans']);
    expect(sheet[0]).toBe('shop');
    expect(more).not.toContain('fans');
    expect(more).toEqual(expect.arrayContaining(['vip', 'watch', 'courses', 'music', 'journal']));
    const wide = [...desktop, ...more];
    const compact = [...mobile, ...sheet];
    expect(new Set(wide).size).toBe(wide.length);
    expect(new Set(compact).size).toBe(compact.length);
    expect(new Set(wide)).toEqual(new Set(compact));
  });

  it.each([
    [true, true, ['questions']],
    [true, false, ['questions']],
    [false, true, ['polls']],
    [false, false, []],
  ] as const)('uses one entry for questions=%s, polls=%s', (questions, polls, expected) => {
    const groups = navigationFor({ questions, polls });
    for (const links of [groups.desktop, groups.mobile, groups.club]) {
      expect(links.filter((id) => id === 'questions' || id === 'polls')).toEqual(expected);
    }
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((id) =>
      id === 'questions' ? questions : id === 'polls' ? polls : true,
    );
    for (const locale of locales) {
      expect(
        publicRoutePaths(locale).filter((path) => path === '/questions' || path === '/polls'),
      ).toEqual(expected.map((id) => '/' + id));
    }
  });

  it('uses only declared route IDs in every navigation group', () => {
    for (const group of Object.values(navigationGroups)) {
      expect(new Set(group).size).toBe(group.length);
      for (const id of group) expect(routeIds).toContain(id);
    }
  });

  it('uses page-level structured data until real content exists', () => {
    expect(routeSchema('music')).toBe('CollectionPage');
    expect(routeSchema('track')).toBe('WebPage');
    expect(routeSchema('about')).toBe('AboutPage');
    expect(routeSchema('faq')).toBe('WebPage');
    expect(routeSchema('fanProfile')).toBe('ProfilePage');
    expect(routes.track.pattern).toBe('/music/[album]/[track]');
  });
});

const disabledSections: [Feature, RouteId[]][] = [
  ['questions', ['questions']],
  ['polls', ['polls']],
  ['music', ['music', 'album', 'track']],
  ['watch', ['watch', 'video']],
  [
    'fans',
    [
      'fans',
      'fanVideos',
      'fanVideo',
      'fanCam',
      'gallery',
      'contests',
      'contest',
      'leaderboard',
      'cityMap',
      'badges',
      'fanOfMonth',
      'fanProfile',
    ],
  ],
  ['fanUploads', ['fanVideos', 'fanVideo', 'fanCam', 'gallery']],
  ['contests', ['contests', 'contest']],
  ['forum', ['community', 'communityCategory', 'thread']],
  ['blog', ['journal', 'post', 'journalCategory', 'journalTag']],
  ['courses', ['courses', 'course', 'lesson']],
  ['events', ['events', 'event']],
  ['shop', ['shop', 'shopCategory', 'product', 'cart', 'checkout', 'orders', 'order']],
  ['account', ['account', 'orders', 'order']],
  ['vip', ['vip']],
  ['adsPage', ['press']],
];

describe('disabled section visibility', () => {
  it.each(disabledSections)(
    'removes %s routes, navigation entries and sitemap samples',
    (disabled, hidden) => {
      vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature !== disabled);
      for (const locale of locales) {
        const visiblePaths = publicRoutePaths(locale);
        for (const id of hidden) {
          expect(isRouteEnabled(id)).toBe(false);
          expect(resolveRoute(routePath(id, locale), locale)).toBeUndefined();
          expect(visiblePaths).not.toContain(routePath(id, locale));
        }
      }
      for (const group of Object.values(navigationGroups)) {
        const visible = group.filter(isRouteEnabled);
        for (const id of hidden) expect(visible).not.toContain(id);
      }
      expect(isRouteEnabled('home')).toBe(true);
      expect(isRouteEnabled('privacy')).toBe(true);
    },
  );

  it('does not hide the fan hub when only fan uploads are disabled', () => {
    vi.spyOn(featureFlags, 'isEnabled').mockImplementation((feature) => feature !== 'fanUploads');
    expect(routeChildren('fans')).toContain('contests');
    expect(routeChildren('fans')).not.toContain('fanVideos');
    expect(isRouteEnabled('fans')).toBe(true);
  });
});
