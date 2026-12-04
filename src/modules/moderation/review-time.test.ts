import { describe, expect, it, vi } from 'vitest';

import { portal } from '@/config/portal';

import { averageReviewMinutes } from './review-time';

import type { Payload } from 'payload';

function context(value: unknown) {
  const execute = vi
    .fn()
    .mockResolvedValue({ rows: value === undefined ? [] : [{ average_minutes: value }] });
  return { payload: { db: { drizzle: { execute } } } as unknown as Payload, execute };
}
describe('measured moderation review time', () => {
  it.each([null, undefined, 'invalid', -1])(
    'uses the configured estimate without valid samples (%s)',
    async (value) => {
      const ctx = context(value);
      expect(await averageReviewMinutes(ctx.payload)).toBe(portal.moderation.averageReviewMinutes);
      expect(ctx.execute).toHaveBeenCalledOnce();
    },
  );
  it.each([
    [0, 1],
    ['0.3', 1],
    ['2.01', 3],
    [12, 12],
  ])('rounds %s minutes up to %s', async (value, expected) => {
    expect(await averageReviewMinutes(context(value).payload)).toBe(expected);
  });
});
