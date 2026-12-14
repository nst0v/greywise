import { describe, expect, it } from 'vitest';

import { badgeCatalog, fashionBadges } from './catalog';
import { replayBadgeStream } from './replay';
import { criteriaSchema } from './schemas';

import type { BadgeInput } from './schemas';

function activity(type: BadgeInput['type'], count: number): BadgeInput[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `1:${type}:${index}`,
    userId: 1,
    type,
    actorId: type === 'ReactionReceived' ? 2 : 1,
    subjectCollection: 'activity',
    subjectId: String(index),
    occurredAt: new Date(Date.UTC(2026, 11, 1 + index)).toISOString(),
  }));
}

const now = '2026-12-14T12:00:00.000Z';
const replay = (events: BadgeInput[]) =>
  replayBadgeStream(events, [...fashionBadges], now)[0]?.badges;

describe('fashion awards', () => {
  it('ships unique codes, valid criteria and both sets of captions', () => {
    expect(new Set(badgeCatalog.map(({ code }) => code)).size).toBe(badgeCatalog.length);
    expect(fashionBadges).toHaveLength(6);
    for (const badge of fashionBadges) {
      expect(badgeCatalog).toContainEqual(badge);
      expect(criteriaSchema.parse(badge.criteria)).toEqual(badge.criteria);
      for (const [ru, uk] of [badge.title, badge.description]) {
        expect(ru.trim()).toBeTruthy();
        expect(uk.trim()).toBeTruthy();
        expect(uk).not.toMatch(/[ыэъё]/iu);
      }
    }
  });

  it.each([
    ['ReactionGiven', 5, 'hermes-parcel'],
    ['ReplyCreated', 3, 'chanel-keyring'],
    ['UploadApproved', 1, 'gucci-scarf'],
    ['DailyVisit', 5, 'dior-perfume'],
    ['ReactionReceived', 10, 'hermes-birkin'],
  ] as const)(
    'awards %s only at the threshold and ignores duplicate events',
    (type, count, code) => {
      const events = activity(type, count);
      const earlier = events.slice(0, -1);
      expect(replay([...earlier, ...earlier]) ?? []).toEqual([]);
      expect(replay(events)).toEqual([code]);
    },
  );

  it('requires both Hermès milestones and withdraws the medal after moderation', () => {
    const outgoing = activity('ReactionGiven', 5);
    const incoming = activity('ReactionReceived', 10);
    const [last, ...others] = incoming;
    if (!last) throw new Error('Missing reaction');
    expect(replay([...outgoing, ...others, { ...last, actorId: 1 }])).toEqual(['hermes-parcel']);
    const events = [...outgoing, ...incoming];
    expect(replay(events)).toEqual(['hermes-birkin', 'hermes-parcel', 'hermesovka']);
    expect(
      replay([...events, { ...last, operation: 'revoke', revokedAt: now }, ...events]),
    ).toEqual(['hermes-parcel']);
  });
});
