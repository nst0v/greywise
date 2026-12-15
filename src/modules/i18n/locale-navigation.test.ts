import { describe, expect, it } from 'vitest';

import { localeDestination, parseScrollRestoration } from './locale-navigation';

describe('locale navigation', () => {
  it('resolves a translated sibling without losing repeated search parameters or fragment', () => {
    expect(
      localeDestination({
        pathname: '/pages/istoriya',
        alternates: { ru: '/pages/istoriya', uk: '/pages/istoriia' },
        currentLocale: 'ru',
        locale: 'uk',
        search: '?tag=music&tag=live',
        hash: '#first-song',
      }),
    ).toEqual({
      path: '/pages/istoriia',
      href: '/pages/istoriia?tag=music&tag=live#first-song',
    });
  });

  it('keeps the equivalent path for ordinary pages and missing translations', () => {
    expect(
      localeDestination({ pathname: '/about', alternates: {}, currentLocale: 'ru', locale: 'uk' }),
    ).toEqual({
      path: '/about',
      href: '/about',
    });
  });

  it.each([
    ['/questions', { ru: '/fans', uk: '/fans' }],
    ['/journal/second', { ru: '/journal/first', uk: '/journal/pershyi' }],
    ['/journal/second', { uk: '/journal/pershyi' }],
    ['/learn/voice/3', { ru: '/courses/piano', uk: '/courses/piano' }],
  ] as const)('ignores stale links on %s and keeps the selected tab', (pathname, alternates) => {
    expect(
      localeDestination({
        pathname,
        alternates,
        currentLocale: 'ru',
        locale: 'uk',
        search: '?tab=past',
        hash: '#polls',
      }),
    ).toEqual({ path: pathname, href: pathname + '?tab=past#polls' });
  });

  it('keeps the lesson number when translating a course slug', () => {
    expect(
      localeDestination({
        pathname: '/learn/holos/3',
        alternates: { uk: '/courses/holos', ru: '/courses/golos' },
        currentLocale: 'uk',
        locale: 'ru',
      }).path,
    ).toBe('/learn/golos/3');
  });

  it.each(['https://external.invalid', '//external.invalid', 'invalid'])(
    'does not accept a nonlocal alternate (%s)',
    (alternate) => {
      expect(
        localeDestination({
          pathname: '/about',
          alternates: { ru: '/about', uk: alternate },
          currentLocale: 'ru',
          locale: 'uk',
        }).path,
      ).toBe('/about');
    },
  );

  it('validates browser scroll restoration data', () => {
    expect(parseScrollRestoration({ path: '/uk/about', x: 0, y: 310 })).toEqual({
      path: '/uk/about',
      x: 0,
      y: 310,
    });
    for (const invalid of [
      null,
      {},
      { path: '/uk', x: 0, y: Infinity },
      { path: '/uk', x: '0', y: 1 },
    ]) {
      expect(parseScrollRestoration(invalid)).toBeNull();
    }
  });
});
