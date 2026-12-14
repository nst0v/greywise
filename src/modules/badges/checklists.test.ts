import { describe, expect, it } from 'vitest';

import { clubTaskCards, currentActivity } from './checklists';

import type { BadgeFact } from './schemas';
import type { BadgeView, ChecklistItem } from './types';

const features = { account: true, forum: true, fanUploads: true };
const now = Date.parse('2026-12-10T12:00:00Z');
const checklist: ChecklistItem[] = [
  { key: 'avatar', complete: false, href: '/uk/account' },
  { key: 'interests', complete: true, href: '/uk/account' },
  { key: 'reaction', complete: true, href: '/uk/community' },
  { key: 'post', complete: false, href: '/uk/community' },
  { key: 'fanCam', complete: false, href: '/uk/fans/cam' },
];
const badges: BadgeView[] = ['level-newcomer', 'level-fan', 'hermes-parcel', 'vip', 'newcomer'].map(
  (code, index) => ({
    id: index + 1,
    awardId: 10 + index,
    code,
    title: code,
    description: '',
    rarity: 'common',
    locked: false,
    secret: false,
    progress: null,
  }),
);
const member = { firstWeek: true, checklist, badges, pinned: [10] };
function event(type: BadgeFact['type'], id = 1): BadgeFact {
  return {
    key: type + id,
    userId: 9,
    type,
    subjectCollection: 'activity',
    subjectId: String(id),
    occurredAt: new Date(Date.UTC(2026, 11, id)).toISOString(),
  };
}

describe('first-week fan tasks', () => {
  it('calculates independent cards from the same existing activity and award state', () => {
    const activity = currentActivity(
      [
        event('ReplyCreated'),
        event('ReactionReceived'),
        event('UploadApproved'),
        ...[1, 2, 3, 4, 5].map((id) => event('ReactionGiven', id)),
        ...[1, 4, 9].map((id) => event('DailyVisit', id)),
      ],
      now,
    );
    const cards = clubTaskCards(member, activity, features, 'uk');
    expect(cards.map(({ key, current, items }) => [key, current, items.length])).toEqual([
      ['checklist', 2, 5],
      ['communityTasks', 5, 5],
      ['collectionTasks', 5, 5],
    ]);
    const links = cards.flatMap((card) => card.items.map((item) => item.href));
    expect(links.every((href) => href.startsWith('/uk/'))).toBe(true);
    expect(links).toContain('/uk/fans/badges#fashion');
    expect(links).toContain('/uk/fans/badges#medals');
  });
  it('ignores revoked and future events, repeat visits and repeat reactions', () => {
    const activity = currentActivity(
      [
        { ...event('ReplyCreated'), revokedAt: new Date(now).toISOString() },
        event('UploadApproved', 11),
        ...[1, 1, 1, 2].map((id) => event('DailyVisit', id)),
        ...[1, 2, 2, 3, 4].map((id) => event('ReactionGiven', id)),
      ],
      now,
    );
    expect(activity).toMatchObject({ days: 2, reactions: 4 });
    expect(clubTaskCards(member, activity, features, 'uk')[1]?.current).toBe(0);
  });
  it('does not count unavailable pins, locked medals or concealed accessories', () => {
    const hidden = badges.map((badge) => ({
      ...badge,
      awardId: null,
      locked: true,
      secret: badge.code === 'hermes-parcel',
    }));
    const cards = clubTaskCards(
      { ...member, badges: hidden },
      currentActivity([], now),
      features,
      'uk',
    );
    const card = cards[2];
    expect(card?.current).toBe(0);
    expect(card?.items.map(({ key }) => key)).not.toContain('firstAccessory');
  });
  it('reroutes reactions to the gallery when the forum is closed and omits disabled steps', () => {
    const activity = currentActivity([], now);
    const galleryOnly = clubTaskCards(
      member,
      activity,
      { ...features, forum: false, account: false },
      'uk',
    );
    expect(galleryOnly[0]?.items.map(({ href }) => href)).toEqual([
      '/uk/fans/gallery',
      '/uk/fans/cam',
    ]);
    expect(galleryOnly[1]?.items.some(({ href }) => href.includes('/community'))).toBe(false);
    const limited = clubTaskCards(member, activity, { ...features, fanUploads: false }, 'uk');
    expect(limited.map(({ items }) => items.length)).toEqual([4, 4, 5]);
    expect(
      limited.flatMap(({ items }) => items).some(({ href }) => /\/(gallery|cam)$/u.test(href)),
    ).toBe(false);
  });
  it('skips empty groups and the entire section after the first week', () => {
    const activity = currentActivity([], now);
    expect(clubTaskCards({ ...member, firstWeek: false }, activity, features, 'uk')).toEqual([]);
    const cards = clubTaskCards(
      { ...member, badges: [] },
      activity,
      { account: false, forum: false, fanUploads: false },
      'uk',
    );
    expect(cards.map(({ key }) => key)).toEqual(['communityTasks']);
  });
});
