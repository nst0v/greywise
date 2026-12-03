import { describe, expect, it } from 'vitest';

import { criterionProgress } from './evaluate';
import { criteriaSchema } from './schemas';

import type { BadgeFact } from './schemas';
const now = '2026-12-08T12:00:00.000Z';
const event = (
  day: number,
  type: BadgeFact['type'] = 'DailyVisit',
  extra: Partial<BadgeFact> = {},
): BadgeFact => ({
  key: `event-${type}-${day}`,
  userId: 1,
  type,
  subjectCollection: 'users',
  subjectId: String(day),
  occurredAt: `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`,
  ...extra,
});
describe('badge criteria', () => {
  it('counts valid events within an optional rolling window', () => {
    const events = [
      event(1, 'PostCreated'),
      event(7, 'PostCreated'),
      event(8, 'PostCreated', { revokedAt: now }),
      event(9, 'PostCreated'),
    ];
    expect(
      criterionProgress({ type: 'counter', event: 'PostCreated', threshold: 2 }, events, { now }),
    ).toEqual({ current: 2, target: 2, complete: true });
    expect(
      criterionProgress(
        { type: 'counter', event: 'PostCreated', threshold: 2, windowDays: 7 },
        events,
        { now },
      ),
    ).toEqual({ current: 1, target: 2, complete: false });
    expect(
      criterionProgress({ type: 'counter', event: 'XpEarned', threshold: 100 }, events, {
        now,
        xp: 99,
      }).complete,
    ).toBe(false);
  });
  it('uses consecutive UTC days, deduplicates visits and permits yesterday as the current streak', () => {
    const events = [event(5), event(6), event(7), event(7)];
    expect(
      criterionProgress({ type: 'streak', event: 'DailyVisit', days: 3 }, events, { now }).complete,
    ).toBe(true);
    expect(
      criterionProgress({ type: 'streak', event: 'DailyVisit', days: 3 }, [event(5), event(7)], {
        now,
      }),
    ).toEqual({ current: 1, target: 3, complete: false });
    expect(
      criterionProgress({ type: 'streak', event: 'DailyVisit', days: 1 }, [event(6)], { now })
        .complete,
    ).toBe(false);
  });
  it('accepts only positive ranks within first N registrations or purchasers', () => {
    const registration = { type: 'firstN', source: 'registration', count: 100 } as const;
    expect(criterionProgress(registration, [], { now, registrationRank: 100 }).complete).toBe(true);
    expect(criterionProgress(registration, [], { now, registrationRank: 101 }).complete).toBe(
      false,
    );
    expect(criterionProgress(registration, [], { now, registrationRank: 0 }).complete).toBe(false);
    expect(
      criterionProgress({ type: 'firstN', source: 'purchase', count: 5 }, [], {
        now,
        purchaseRank: 5,
      }).complete,
    ).toBe(true);
  });
  it('keeps manual awards explicit and requires every composite child', () => {
    expect(criterionProgress({ type: 'manual' }, [], { now }).complete).toBe(false);
    expect(criterionProgress({ type: 'manual' }, [], { now, manual: true }).complete).toBe(true);
    const criterion = {
      type: 'composite',
      allOf: [{ type: 'counter', event: 'DailyVisit', threshold: 1 }, { type: 'manual' }],
    } as const;
    expect(criterionProgress(criteriaSchema.parse(criterion), [event(7)], { now }).complete).toBe(
      false,
    );
    expect(
      criterionProgress(criteriaSchema.parse(criterion), [event(7)], { now, manual: true })
        .complete,
    ).toBe(true);
  });
  it('rejects unknown events, unbounded recursion and invalid thresholds', () => {
    expect(
      criteriaSchema.safeParse({ type: 'counter', event: 'arbitrary', threshold: 1 }).success,
    ).toBe(false);
    expect(
      criteriaSchema.safeParse({ type: 'counter', event: 'PostCreated', threshold: 0 }).success,
    ).toBe(false);
    let nested: unknown = { type: 'manual' };
    for (let i = 0; i < 5; i++) nested = { type: 'composite', allOf: [nested] };
    expect(criteriaSchema.safeParse(nested).success).toBe(false);
  });
});
