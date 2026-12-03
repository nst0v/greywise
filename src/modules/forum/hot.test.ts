import { describe, expect, it } from 'vitest';

import { hotScore } from './hot';

describe('forum hot score', () => {
  it('uses the specified weights and time decay', () => {
    expect(
      hotScore({ reactions: 10, replies: 5, uniqueRepliers: 3, views: 100, ageHours: 2 }),
    ).toBe(46 / 8);
  });
  it('is deterministic, finite for future timestamps and zero for empty threads', () => {
    const values = { reactions: 1, replies: 2, uniqueRepliers: 1, views: 0, ageHours: 0 };
    expect(hotScore(values)).toBe(hotScore(values));
    expect(hotScore({ ...values, ageHours: -1 })).toBe(hotScore(values));
    expect(hotScore({ reactions: 0, replies: 0, uniqueRepliers: 0, views: 0, ageHours: 0 })).toBe(
      0,
    );
  });
});
