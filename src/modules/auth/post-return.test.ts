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

it.each([
  ['ru', 'EUR'],
  ['ru', 'RUB'],
  ['uk', 'UAH'],
] as const)('resumes a %s course quote in %s only after sign-in', (locale, currency) => {
  const path = `/${locale}/checkout?kind=course&productId=42&currency=${currency}&tariff=group-2`;
  const onboarding = `/${locale}/onboarding`;
  expect(postLoginDestination(`/${locale}/`, locale, query(path))).toBe(path);
  expect(postLoginDestination(onboarding, locale, query(path))).toBe(onboarding);
  const other = locale === 'ru' ? 'uk' : 'ru';
  expect(postLoginDestination(`/${other}/`, other, query(path))).toBe(`/${other}/`);
});

it.each([
  'kind=order&productId=1&currency=EUR&tariff=group',
  'kind=course&productId=0&currency=EUR&tariff=group',
  'kind=course&productId=9007199254740992&currency=EUR&tariff=group',
  'kind=course&productId=1&currency=USD&tariff=group',
  'kind=course&productId=1&currency=EUR&tariff=',
  'kind=course&productId=1&currency=EUR&tariff=group&amount=1',
  'kind=course&productId=1&currency=EUR&tariff=group%26next%3Dadmin',
  'kind=course&productId=1&currency=EUR&tariff=group#pay',
])('ignores a malformed checkout return query %s', (params) => {
  expect(postLoginDestination('/ru/', 'ru', query('/ru/checkout?' + params))).toBe('/ru/');
});

it('keeps the profile as the default after password login and resumes a local action', () => {
  expect(postLoginDestination('/ru/account', 'ru', '')).toBe('/ru/account');
  expect(postLoginDestination('/ru/account', 'ru', query('/ru/fans?pin=1'))).toBe('/ru/fans?pin=1');
  expect(postLoginDestination('/ru/account', 'ru', query('/ru/admin'))).toBe('/ru/account');
});

it.each(['/ru/questions#ask', '/ru/polls/31'])(
  'resumes a question or a vote at %s only after login',
  (path) => {
    expect(postLoginDestination('/ru/account', 'ru', query(path))).toBe(path);
    expect(postLoginDestination('/ru/onboarding', 'ru', query(path))).toBe('/ru/onboarding');
    expect(postLoginDestination('/uk/account', 'uk', query(path))).toBe('/uk/account');
  },
);

it.each([
  '/ru/questions?tab=saved#ask',
  '/ru/questions#ask&next=/admin',
  '/ru/polls/0',
  '/ru/polls/2147483648',
  '/ru/polls/1/../../admin',
])('rejects invalid community return targets %s', (path) => {
  expect(postLoginDestination('/ru/account', 'ru', query(path))).toBe('/ru/account');
});
