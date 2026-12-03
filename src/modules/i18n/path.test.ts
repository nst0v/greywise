import { describe, expect, it } from 'vitest';

import { isPageHref } from './path';

describe('persistent player navigation targets', () => {
  it.each([
    '/',
    '/ru/music/album/song',
    '/uk/journal/story?page=2',
    '/ru/fans/fan.name',
    '/apiary',
  ])('uses client navigation for page %s', (href) => {
    expect(isPageHref(href)).toBe(true);
  });
  it.each([
    'https://example.invalid/course',
    '//example.invalid/course',
    '/api/content/calendar/1',
    '/api?file=1',
    '/ru/journal/rss.xml',
    '/event.ics?locale=uk',
    '/export.zip',
    '/document.pdf',
    '#section',
    'mailto:artist@example.invalid',
  ])('keeps native navigation for %s', (href) => {
    expect(isPageHref(href)).toBe(false);
  });
});
