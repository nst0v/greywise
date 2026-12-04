import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { badgeFactsForSource, releaseDayFact } from './source';

import type { RewardCollection } from './source-policy';
import type { Payload } from 'payload';

type Row = Record<string, unknown>;
const now = '2026-12-04T12:00:00.000Z';
const createdAt = '2026-12-01T10:00:00.000Z';
function fixture(collection: string, value?: Row, related: Record<string, Row> = {}) {
  const records = { ...related, ...(value ? { [`${collection}:10`]: { id: 10, ...value } } : {}) };
  const find = vi.fn(async (options: { collection: string; where: { id: { equals: number } } }) => {
    const doc = records[`${options.collection}:${options.where.id.equals}`];
    return { docs: doc ? [doc] : [] };
  });
  return { payload: { find } as unknown as Payload, find };
}
async function facts(collection: RewardCollection, value?: Row, related: Record<string, Row> = {}) {
  const test = fixture(collection, value, related);
  return badgeFactsForSource(test.payload, collection, 10, now);
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
});
afterEach(() => vi.useRealTimers());

describe('reward source authorization and provenance', () => {
  it('does not synthesize rewards for missing records and reads a bounded source without relation expansion', async () => {
    const test = fixture('users');
    expect(await badgeFactsForSource(test.payload, 'users', 10, now)).toEqual([]);
    expect(test.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { id: { equals: 10 } },
      }),
    );
  });
  it('emits deterministic public facts without personal fields or secret media keys', async () => {
    const result = await facts('users', {
      createdAt,
      avatar: 8,
      interests: ['music'],
      email: 'private@example.invalid',
      password: 'private password',
    });
    expect(result.map((entry) => [entry.type, entry.occurredAt])).toEqual([
      ['Registered', createdAt],
      ['AvatarAdded', now],
      ['InterestsPicked', now],
    ]);
    expect(result.map((entry) => entry.key)).toEqual([
      '10:Registered:users:10',
      '10:AvatarAdded:users:10',
      '10:InterestsPicked:users:10',
    ]);
    expect(JSON.stringify(result)).not.toContain('private');
    expect(await facts('users', {})).toMatchObject([{ type: 'Registered', occurredAt: now }]);
  });
  it.each(['deletedAt', 'bannedAt', 'anonymizedAt'])(
    'withholds registration rewards for %s identities',
    async (field) => {
      expect(await facts('users', { [field]: now, avatar: 1, interests: ['music'] })).toEqual([]);
    },
  );
  it.each([
    { status: 'pending' },
    { status: 'hidden' },
    { status: 'rejected' },
    { deletedAt: now },
    { hiddenAt: now },
    { linkedPublished: false },
    { linkedCollection: 'videos' },
    { author: null },
    { author: '7' },
  ])('does not reward nonpublic, linked or unauthored threads: %j', async (extra) => {
    expect(await facts('threads', { author: { id: 7 }, status: 'visible', ...extra })).toEqual([]);
  });
  it('distinguishes authored threads from approved replies and checks their parent', async () => {
    expect(await facts('threads', { author: 7, createdAt })).toMatchObject([
      { type: 'ThreadCreated', userId: 7, occurredAt: createdAt },
      { type: 'PostCreated', userId: 7 },
    ]);
    expect(
      await facts(
        'posts_forum',
        { author: 7, thread: { id: 20 } },
        { 'threads:20': { status: 'visible' } },
      ),
    ).toMatchObject([{ type: 'ReplyCreated', data: { threadId: 20 } }]);
    for (const value of [
      { author: 7 },
      { author: 7, status: 'pending', thread: 20 },
      { author: null, thread: 20 },
      { author: 7, thread: 20 },
    ])
      expect(await facts('posts_forum', value)).toEqual([]);
    expect(
      await facts('posts_forum', { author: 7, thread: 20 }, { 'threads:20': { status: 'hidden' } }),
    ).toEqual([]);
  });
  it('does not award received reactions to the actor and deduplicates reactions by actor/target rather than row', async () => {
    const source = { user: { id: 7 }, targetCollection: 'threads', targetId: 20, createdAt };
    const result = await facts('reactions', source, {
      'threads:20': { author: 8, status: 'visible' },
    });
    expect(result).toMatchObject([
      {
        type: 'ReactionGiven',
        userId: 7,
        subjectId: '7:threads:20',
        data: { targetId: '20', threadId: '20' },
      },
      { type: 'ReactionReceived', userId: 8, actorId: 7 },
    ]);
    expect(await facts('reactions', source, { 'threads:20': { author: 7 } })).toHaveLength(1);
    expect(await facts('reactions', source, { 'threads:20': {} })).toHaveLength(1);
    const upload = await facts(
      'reactions',
      { user: 7, targetCollection: 'fanUploads', targetId: 20 },
      { 'fanUploads:20': { author: 8, status: 'approved' } },
    );
    expect(upload).toHaveLength(2);
    expect(upload[0]?.data?.threadId).toBeUndefined();
  });
  it.each([{ user: null }, { targetId: -1 }, { targetId: '20' }, { targetCollection: 'users' }])(
    'refuses malformed reaction references: %j',
    async (extra) => {
      expect(
        await facts('reactions', { user: 7, targetCollection: 'threads', targetId: 20, ...extra }),
      ).toEqual([]);
    },
  );
  it('requires both an approved reaction target and its visible discussion', async () => {
    const source = { user: 7, targetCollection: 'posts_forum', targetId: 20 };
    expect(await facts('reactions', source)).toEqual([]);
    expect(
      await facts('reactions', source, { 'posts_forum:20': { author: 8, status: 'pending' } }),
    ).toEqual([]);
    expect(
      await facts('reactions', source, { 'posts_forum:20': { author: 8, thread: 30 } }),
    ).toEqual([]);
    expect(
      await facts('reactions', source, {
        'posts_forum:20': { author: 8, thread: 30 },
        'threads:30': { deletedAt: now },
      }),
    ).toEqual([]);
    expect(
      await facts('reactions', source, {
        'posts_forum:20': { author: 8, thread: 30 },
        'threads:30': {},
      }),
    ).toMatchObject([
      { type: 'ReactionGiven', data: { threadId: '30' } },
      { type: 'ReactionReceived' },
    ]);
  });
  it('awards only approved fan works and scopes contest participation to member and contest', async () => {
    const result = await facts('fanUploads', {
      author: { id: 7 },
      status: 'approved',
      source: 'fanCam',
      contest: { id: 20 },
    });
    expect(result.map((entry) => entry.type)).toEqual([
      'UploadApproved',
      'FanCamCreated',
      'ContestEntered',
    ]);
    expect(result[2]?.subjectId).toBe('20:7');
    expect(await facts('fanUploads', { author: 7, status: 'approved' })).toHaveLength(1);
    expect(await facts('fanUploads', { author: 7, status: 'pending' })).toEqual([]);
    expect(await facts('fanUploads', { status: 'approved' })).toEqual([]);
  });
  it('announces a contest winner only after publication and closure, with an approved existing work', async () => {
    const contest = { _status: 'published', status: 'finished', winnerUpload: { id: 20 } };
    expect(
      await facts('contests', contest, {
        'fanUploads:20': { author: { id: 7 }, status: 'approved' },
      }),
    ).toMatchObject([{ type: 'ContestWon', userId: 7, data: { contestId: 10, targetId: '20' } }]);
    for (const extra of [{ _status: 'draft' }, { status: 'voting' }, { winnerUpload: null }])
      expect(await facts('contests', { ...contest, ...extra })).toEqual([]);
    for (const winner of [
      undefined,
      { status: 'pending' },
      { status: 'approved', deletedAt: now },
      { status: 'approved', author: null },
    ])
      expect(await facts('contests', contest, winner ? { 'fanUploads:20': winner } : {})).toEqual(
        [],
      );
  });
  it.each(['active', 'canceled'])(
    'recognizes a still-paid %s subscription without exposing financial data',
    async (status) => {
      expect(
        await facts('subscriptions', {
          user: 7,
          status,
          currentPeriodEnd: '2027-01-01',
          currentPeriodStart: createdAt,
          amount: 999,
          paymentMethodId: 'private',
        }),
      ).toMatchObject([
        { type: 'SubscriptionActivated', occurredAt: createdAt, data: { sourceId: '10' } },
      ]);
      expect(
        JSON.stringify(
          await facts('subscriptions', {
            user: 7,
            status,
            currentPeriodEnd: '2027-01-01',
            paymentMethodId: 'private',
            email: 'private',
          }),
        ),
      ).not.toContain('private');
    },
  );
  it.each([
    { user: null },
    { status: 'pending' },
    { currentPeriodEnd: null },
    { currentPeriodEnd: now },
  ])('withholds unowned/unpaid/expired subscription rewards: %j', async (extra) => {
    expect(
      await facts('subscriptions', {
        user: 7,
        status: 'active',
        currentPeriodEnd: '2027-01-01',
        ...extra,
      }),
    ).toEqual([]);
  });
  it('uses verified attendance and recorded completion, never a manual enrollment as a purchase', async () => {
    expect(
      await facts('eventAttendance', {
        user: 7,
        type: 'attended',
        verifiedAt: createdAt,
        event: { id: 20 },
      }),
    ).toMatchObject([
      { type: 'EventAttendanceVerified', occurredAt: createdAt, data: { eventId: 20 } },
    ]);
    for (const value of [
      { user: 7, type: 'going', verifiedAt: now },
      { user: 7, type: 'attended' },
      { type: 'attended', verifiedAt: now },
    ])
      expect(await facts('eventAttendance', value)).toEqual([]);
    expect(
      await facts('courseEnrollments', {
        user: 7,
        source: 'payment',
        grantedAt: createdAt,
        completedAt: now,
      }),
    ).toMatchObject([
      { type: 'CoursePurchased', occurredAt: createdAt },
      { type: 'CourseCompleted', occurredAt: now },
    ]);
    expect(
      await facts('courseEnrollments', { user: 7, source: 'manual', completedAt: now }),
    ).toMatchObject([{ type: 'CourseCompleted' }]);
    expect(
      await facts('courseEnrollments', { user: 7, source: 'payment', expiresAt: now }),
    ).toEqual([]);
    expect(await facts('courseEnrollments', {})).toEqual([]);
    expect(
      await facts('courseEnrollments', { user: 7, source: 'payment', expiresAt: '2027-01-01' }),
    ).toMatchObject([{ type: 'CoursePurchased', occurredAt: now }]);
  });
  it('limits merch rewards to delivered orders and monthly awards to announced months', async () => {
    expect(await facts('orders', { user: 7, status: 'delivered' })).toMatchObject([
      { type: 'MerchOrderCompleted' },
    ]);
    expect(await facts('orders', { user: 7, status: 'pending' })).toEqual([]);
    expect(await facts('orders', { status: 'delivered' })).toEqual([]);
    expect(await facts('fanOfMonth', { user: 7, month: '2026-11' })).toMatchObject([
      { type: 'FanOfMonth', occurredAt: '2026-11-01T00:00:00.000Z' },
    ]);
    expect(await facts('fanOfMonth', { user: 7, month: '2027-01' })).toEqual([]);
    expect(await facts('fanOfMonth', { user: 7 })).toEqual([]);
    expect(await facts('fanOfMonth', { month: '2026-11' })).toEqual([]);
    expect(await facts('tracks', {})).toEqual([]);
  });
});

describe('release-day listening rewards', () => {
  it('uses the exact first-day interval of a published album', async () => {
    const test = fixture(
      'tracks',
      { _status: 'published', album: { id: 20 } },
      { 'albums:20': { _status: 'published', isPublished: true, releaseDate: createdAt } },
    );
    expect(await releaseDayFact(test.payload, 10, 7, createdAt)).toMatchObject({
      type: 'ReleaseDayListened',
      userId: 7,
    });
    expect(await releaseDayFact(test.payload, 10, 7, '2026-12-02T09:59:59.999Z')).toBeDefined();
    expect(await releaseDayFact(test.payload, 10, 7, '2026-12-01T09:59:59.999Z')).toBeUndefined();
    expect(await releaseDayFact(test.payload, 10, 7, '2026-12-02T10:00:00.000Z')).toBeUndefined();
  });
  it.each([
    { track: undefined },
    { track: { _status: 'draft', album: 20 } },
    { track: { _status: 'published' } },
    { album: undefined },
    { album: { _status: 'draft', isPublished: true } },
    { album: { _status: 'published', isPublished: false } },
    { album: { _status: 'published', isPublished: true } },
    { album: { _status: 'published', isPublished: true, releaseDate: 'invalid' } },
  ])('rejects unpublished, missing or undated release sources: %j', async (entry) => {
    const test = fixture(
      'tracks',
      'track' in entry ? entry.track : { _status: 'published', album: 20 },
      'album' in entry && entry.album ? { 'albums:20': entry.album } : {},
    );
    expect(await releaseDayFact(test.payload, 10, 7, now)).toBeUndefined();
  });
});
