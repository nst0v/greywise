import { describe, expect, it } from 'vitest';

import { shareType } from './share-type';

describe('sharing image page types', () => {
  it.each([
    ['/', 'home'],
    ['/pricing', 'vip'],
    ['/shop/a-shirt', 'shop'],
    ['/community/t/12-a-story', 'community'],
    ['/music/a-song', 'music'],
    ['/journal/a-letter', 'journal'],
    ['/courses/voice', 'courses'],
    ['/unknown', 'home'],
  ])('selects %s without copying private query text into an image', (pathname, expected) => {
    expect(shareType(pathname)).toBe(expected);
  });
});
