import { describe, expect, it } from 'vitest';

import { allocateXp } from './xp';

import type { BadgeFact } from './schemas';
const event = (
  index: number,
  type: BadgeFact['type'],
  extra: Partial<BadgeFact> = {},
): BadgeFact => ({
  key: `${type}-${String(index).padStart(3, '0')}`,
  userId: 1,
  type,
  subjectCollection: 'threads',
  subjectId: String(index),
  occurredAt: '2026-12-01T12:00:00.000Z',
  ...extra,
});
const total = (facts: BadgeFact[]) => allocateXp(facts).reduce((sum, item) => sum + item.amount, 0);
describe('XP allocations', () => {
  it('uses the exact activity rewards', () => {
    for (const [type, amount] of [
      ['PostCreated', 5],
      ['ReplyCreated', 3],
      ['ReactionReceived', 1],
      ['UploadApproved', 10],
      ['ContestEntered', 15],
      ['ContestWon', 100],
      ['DailyVisit', 2],
      ['SubscriptionActivated', 50],
    ] as const)
      expect(total([event(1, type)])).toBe(amount);
  });
  it('caps reaction receipts at twenty per UTC day and ignores self reactions', () => {
    const reactions = Array.from({ length: 25 }, (_, i) =>
      event(i, 'ReactionReceived', { actorId: i + 2 }),
    );
    expect(total(reactions)).toBe(20);
    expect(total([...reactions, event(30, 'ReactionReceived', { actorId: 1 })])).toBe(20);
    expect(total([event(1, 'ReactionReceived', { actorId: 1 })])).toBe(0);
  });
  it('caps all daily activity at 150 and permits a fresh UTC-day budget', () => {
    const posts = Array.from({ length: 40 }, (_, i) => event(i, 'PostCreated'));
    expect(total(posts)).toBe(150);
    expect(
      total([...posts, event(50, 'ContestWon', { occurredAt: '2026-12-02T00:00:00.000Z' })]),
    ).toBe(250);
    expect(total([...posts, event(50, 'ContestWon', { userId: 2 })])).toBe(250);
  });
  it('awards visits only once per UTC day and ignores duplicate keys', () => {
    const visit = event(1, 'DailyVisit');
    expect(total([visit, visit, event(2, 'DailyVisit')])).toBe(2);
    const post = event(1, 'PostCreated');
    expect(total([post, post])).toBe(5);
  });
  it('revokes removed content without recycling the same day cap and is order independent', () => {
    const posts = Array.from({ length: 31 }, (_, i) => event(i, 'PostCreated'));
    const removed = posts.map((post, i) =>
      i === 0 ? { ...post, revokedAt: '2026-12-01T15:00:00.000Z' } : post,
    );
    expect(total(removed)).toBe(145);
    expect(allocateXp([...removed].reverse())).toEqual(allocateXp(removed));
  });
});
