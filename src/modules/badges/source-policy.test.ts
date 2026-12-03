import { expect, it } from 'vitest';

import { shouldRevokeSource } from './source-policy';

it('preserves purchase and course milestones after access expires', () => {
  expect(shouldRevokeSource('subscriptions', { status: 'expired' }, false)).toBe(false);
  expect(
    shouldRevokeSource('courseEnrollments', { expiresAt: '2020-01-01T00:00:00.000Z' }, false),
  ).toBe(false);
});

it('revokes removed or moderated content', () => {
  expect(shouldRevokeSource('posts_forum', { status: 'hidden' }, false)).toBe(true);
  expect(shouldRevokeSource('fanUploads', { status: 'rejected' }, false)).toBe(true);
  expect(shouldRevokeSource('threads', {}, true)).toBe(true);
  expect(shouldRevokeSource('posts_forum', { status: 'visible' }, false)).toBe(false);
});
