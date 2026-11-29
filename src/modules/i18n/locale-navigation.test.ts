import { describe, expect, it } from 'vitest';

import { localeDestination, parseScrollRestoration } from './locale-navigation';

describe('locale navigation', () => {
  it('resolves a translated sibling without losing repeated search parameters or fragment', () => {
    expect(
      localeDestination({
        pathname: '/pages/istoriya',
        alternates: { ru: '/pages/istoriya', uk: '/pages/istoriia' },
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
    expect(localeDestination({ pathname: '/about', alternates: {}, locale: 'uk' })).toEqual({
      path: '/about',
      href: '/about',
    });
  });

  it.each(['https://external.invalid', '//external.invalid', 'invalid'])(
    'does not accept a nonlocal alternate (%s)',
    (alternate) => {
      expect(
        localeDestination({ pathname: '/about', alternates: { uk: alternate }, locale: 'uk' }).path,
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
