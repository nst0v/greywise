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
    ['/uk/community/t/1-topic', 'article'],
    ['/ru/questions', 'questions'],
    ['/uk/polls/12', 'poll'],
    ['/ru/watch', 'video'],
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
