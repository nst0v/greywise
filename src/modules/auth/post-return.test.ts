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

it.each([
  '/ru/community?compose=1',
  '/ru/community/fan-art?compose=1',
  '/ru/community/t/23-discussion',
])('resumes a forum action after sign-in at %s', (path) => {
  expect(postLoginDestination('/ru/', 'ru', query(path))).toBe(path);
  expect(postLoginDestination('/ru/onboarding', 'ru', query(path))).toBe('/ru/onboarding');
  expect(postLoginDestination('/uk/', 'uk', query(path))).toBe('/uk/');
});
it.each([
  '/ru/community/%2F?compose=1',
  '/ru/community/..?compose=1',
  '/ru/community?compose=1&next=evil',
  '/ru/community/t/0-discussion',
  '/ru/community/t/123-discussion?other=1',
])('ignores a malformed forum redirect %s', (path) => {
  expect(postLoginDestination('/ru/', 'ru', query(path))).toBe('/ru/');
});

it('resumes only a local fan pin preview with no location in the URL', () => {
  const path = '/uk/fans?pin=1';
  expect(postLoginDestination('/uk/', 'uk', query(path))).toBe(path);
  expect(postLoginDestination('/uk/onboarding', 'uk', query(path))).toBe('/uk/onboarding');
  expect(postLoginDestination('/ru/', 'ru', query(path))).toBe('/ru/');
  expect(postLoginDestination('/uk/', 'uk', query(path + '&next=elsewhere'))).toBe('/uk/');
});
