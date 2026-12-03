import { expect, it } from 'vitest';

import { forumImageUrl, validForumImageUrl } from './image-token';

it('expires forum attachments after ten minutes and binds the signature to the file', () => {
  const now = Date.parse('2026-12-03T12:00:00Z');
  const url = new URL(forumImageUrl(12, now), 'https://greywiese.invalid');
  expect(validForumImageUrl(12, url, now)).toBe(true);
  expect(validForumImageUrl(13, url, now)).toBe(false);
  expect(validForumImageUrl(12, url, now + 600000)).toBe(false);
  url.searchParams.set('expires', String(Math.floor(now / 1000) + 6000));
  expect(validForumImageUrl(12, url, now)).toBe(false);
});
