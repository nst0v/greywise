import { describe, expect, it } from 'vitest';

import { navigationShape, pageShape } from './navigation';

describe('public page loading', () => {
  it.each([
    ['/ru', 'home'],
    ['/uk/', 'home'],
    ['/ru/journal', 'archive'],
    ['/uk/journal/category/test', 'archive'],
    ['/ru/journal/tag/test', 'archive'],
    ['/uk/journal/reading', 'article'],
    ['/ru/community/news', 'forum'],
    ['/uk/community/t/1-topic', 'forum'],
    ['/ru/questions', 'questions'],
    ['/uk/polls/12', 'poll'],
    ['/ru/watch', 'video'],
    ['/uk/watch/example', 'player'],
    ['/uk/music', 'gallery'],
    ['/ru/fans/gallery', 'gallery'],
    ['/uk/fans/videos/3', 'article'],
    ['/ru/courses', 'gallery'],
    ['/uk/shop', 'shop'],
    ['/ru/shop/p/shirt', 'product'],
    ['/uk/shop/cart', 'form'],
    ['/ru/auth/login', 'form'],
    ['/uk/account/notifications', 'rows'],
    ['/ru/vip', 'plans'],
    ['/uk/legal/privacy', 'article'],
  ])('chooses a matching composition for %s', (path, shape) => {
    expect(pageShape(path)).toBe(shape);
  });

  const from = new URL('https://example.test/ru/journal?format=photo');
  it('keeps the directory visible only within the same localized forum', () => {
    const all = new URL('/ru/community', from);
    const section = new URL('/ru/community/news?filter=hot', from);
    const thread = new URL('/ru/community/t/1-discussion', from);
    expect(navigationShape(all, thread)).toBe('update');
    expect(navigationShape(thread, section)).toBe('update');
    expect(navigationShape(section, all)).toBe('update');
    expect(navigationShape(thread, new URL('#post-3', thread))).toBeNull();
    expect(navigationShape(from, thread)).toBe('forum');
    expect(navigationShape(thread, new URL('/uk/community', from))).toBe('forum');
    expect(navigationShape(thread, new URL('/ru/search', from))).toBe('forum');
  });

  it('keeps content in place when only the results change', () => {
    expect(navigationShape(from, new URL('?format=video', from))).toBe('update');
    expect(navigationShape(from, new URL('/ru/journal', from))).toBe('update');
    expect(navigationShape(from, new URL('/uk/journal#series', from))).toBe('archive');
  });

  it.each([
    '',
    '#series',
    '/api/media',
    '/admin',
    '/ru/journal/rss.xml',
    'https://other.example/ru',
  ])('does not cover the page for a non-navigation or independent destination %s', (href) => {
    expect(navigationShape(from, new URL(href, from))).toBeNull();
  });
});
