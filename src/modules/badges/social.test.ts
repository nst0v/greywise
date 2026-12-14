import { describe, expect, it } from 'vitest';

import { badgeCatalog, socialBadges } from './catalog';
import { socialBadgeFacts } from './events';
import { replayBadgeStream } from './replay';
import { criteriaSchema } from './schemas';

const now = '2026-12-14T12:00:00.000Z';
const profile = { instagram: 'private.ig', telegramHandle: 'private_tg' };
const facts = (doc: Record<string, unknown>, previousDoc?: Record<string, unknown>) =>
  socialBadgeFacts({ id: 8, doc, previousDoc }, now);

describe('private handles and club awards', () => {
  it('distinguishes social networks and gives no XP for a repeated milestone', () => {
    const saved = facts(profile);
    expect(saved).toHaveLength(2);
    expect(JSON.stringify(saved)).not.toContain('private');
    for (const badge of socialBadges) {
      expect(badgeCatalog).toContainEqual(badge);
      expect(criteriaSchema.parse(badge.criteria)).toEqual(badge.criteria);
      expect(badge.title[1] + badge.description[1]).not.toMatch(/[ыэъё]/iu);
      const events = saved.filter(({ type }) => type === badge.criteria.event);
      expect(replayBadgeStream([...events, ...events], socialBadges, now)).toEqual([
        { userId: 8, xp: 0, badges: [badge.code], eventCount: 1, revokedCount: 0 },
      ]);
    }
    expect(facts(profile, { instagram: profile.instagram }).map(({ type }) => type)).toEqual([
      'TelegramHandleAdded',
    ]);
    expect(facts(profile, profile)).toEqual([]);
    expect(facts({ instagram: null, telegramHandle: '' }, profile)).toEqual([]);
  });

  it('ignores malformed handles and independent authentication and messaging fields', () => {
    expect(
      facts({
        instagram: ' ',
        telegramHandle: 'bad.link',
        telegramId: '12345',
        telegramUsername: 'account',
      }),
    ).toEqual([]);
  });

  it.each(['bannedAt', 'anonymizedAt', 'deletedAt'])(
    'withholds awards from users with %s',
    (field) => {
      expect(facts({ ...profile, [field]: now })).toEqual([]);
    },
  );
});
