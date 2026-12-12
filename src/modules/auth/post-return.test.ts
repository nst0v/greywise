import { expect, it } from 'vitest';

import { postLoginDestination } from './post-return';

const query = (path: string) => '?returnTo=' + encodeURIComponent(path);
it('resumes a post only after sign-in is complete', () => {
  const path = '/ru/journal/demo-blog-week#post-comments';
  expect(postLoginDestination('/ru/', 'ru', query(path))).toBe(path);
  expect(postLoginDestination('/ru/onboarding', 'ru', query(path))).toBe('/ru/onboarding');
  expect(postLoginDestination('/uk/', 'uk', query(path))).toBe('/uk/');
});
it.each([
  'https://example.invalid',
  '//example.invalid',
  '/ru/journal/..#discussion',
  '/ru/journal/%2F#discussion',
  '/ru/admin',
  '/ru/journal/a?next=evil#discussion',
])('ignores a non-post login target %s', (path) => {
  expect(postLoginDestination('/ru/', 'ru', query(path))).toBe('/ru/');
});
