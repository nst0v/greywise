import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getPublicProfile } from '@/modules/account/profile';
import { updateProfile } from '@/modules/account/service';
import {
  acknowledgeBadge,
  pinBadges,
  recordDailyVisit,
  saveLeaderboardPrivacy,
} from '@/modules/badges/actions';
import { getBadgeState } from '@/modules/badges/read';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const sessions: Headers[] = [];
let badgeId = 0;
const awards: number[] = [];
const marker = Date.now();
const headers = (index = 0) => {
  const value = sessions[index];
  if (!value) throw new Error('Missing badge session fixture.');
  return value;
};
const userId = (index = 0) => {
  const user = users[index];
  if (!user) throw new Error('Missing badge user fixture.');
  return user.id;
};

beforeAll(async () => {
  payload = await getPayloadClient();
  for (let index = 0; index < 2; index++) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: { ...userFactory('ru', (marker + index) % 1_000_000_000, 'fan'), _verified: true },
    });
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    sessions.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  const badge = await payload.create({
    collection: 'badges',
    overrideAccess: true,
    data: {
      code: `actions-${marker}`,
      title: 'Наш вечер',
      rarity: 'rare',
      criteria: { type: 'manual' },
    },
  });
  badgeId = badge.id;
  for (const user of users) {
    const award = await payload.create({
      collection: 'userBadges',
      overrideAccess: true,
      data: {
        user: user.id,
        badge: badgeId,
        awardedAt: new Date().toISOString(),
        sourceKey: 'manual',
      },
    });
    awards.push(award.id);
  }
}, 60000);

afterAll(async () => {
  if (!payload) return;
  const ids = users.map((user) => user.id);
  for (const id of ids) {
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE task_slug::text LIKE 'badge-%' AND (input->>'recordId'=${String(id)} OR input->'event'->>'userId'=${String(id)})`,
    );
  }
  for (const collection of [
    'badgeEvents',
    'xpEvents',
    'userBadges',
    'authAuditLogs',
    'notifications',
  ] as const)
    await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
  if (badgeId) await payload.delete({ collection: 'badges', id: badgeId, overrideAccess: true });
  for (const id of ids) await payload.delete({ collection: 'users', id, overrideAccess: true });
  await payload.destroy();
}, 60000);

describe('reward actions on PostgreSQL', () => {
  it('shares a profile city only after the member opts in', async () => {
    const member = users[1];
    if (!member) throw new Error('Missing profile fixture.');
    await updateProfile(headers(1), {
      city: 'Київ',
      privacy: { publicProfile: true, showCity: false, showBadges: false, showUploads: false },
    });
    expect((await getPublicProfile(member.nickname, 'ru'))?.city).toBeNull();
    await updateProfile(headers(1), {
      privacy: { publicProfile: true, showCity: true, showBadges: false, showUploads: false },
    });
    expect((await getPublicProfile(member.nickname, 'uk'))?.city).toBe('Київ');
  });
  it('claims an unlock once across concurrent tabs and never claims someone else’s award', async () => {
    const input = { awardId: awards[0] };
    const result = await Promise.all([
      acknowledgeBadge(headers(), input),
      acknowledgeBadge(headers(), input),
    ]);
    expect(result.filter((item) => item.claimed)).toHaveLength(1);
    expect(await acknowledgeBadge(headers(1), input)).toEqual({ claimed: false });
  });

  it('validates pins, rejects foreign/revoked awards and preserves profile privacy', async () => {
    await expect(pinBadges(headers(), { ids: [awards[1]] })).rejects.toMatchObject({ status: 400 });
    await expect(pinBadges(headers(), { ids: [1, 2, 3, 4] })).rejects.toMatchObject({
      status: 400,
    });
    await pinBadges(headers(), { ids: [awards[0]] });
    let user = await payload.findByID({
      collection: 'users',
      id: userId(),
      overrideAccess: true,
      depth: 0,
    });
    expect(user.pinnedBadges).toEqual([awards[0]]);
    expect(user.privacy?.showBadges).toBe(true);
    expect(user.privacy?.publicProfile).toBe(false);
    await payload.update({
      collection: 'userBadges',
      id: awards[0] ?? 0,
      overrideAccess: true,
      data: { revokedAt: new Date().toISOString() },
    });
    await expect(pinBadges(headers(), { ids: [awards[0]] })).rejects.toMatchObject({ status: 400 });
    expect((await getBadgeState(headers(), 'ru')).pinned).toEqual([]);
    await pinBadges(headers(), { ids: [] });
    await saveLeaderboardPrivacy(headers(), { optOut: true });
    user = await payload.findByID({
      collection: 'users',
      id: userId(),
      overrideAccess: true,
      depth: 0,
    });
    expect(user.privacy?.leaderboardOptOut).toBe(true);
    expect(user.privacy?.showBadges).toBe(true);
  });

  it('queues one UTC daily visit and rejects unauthenticated writes', async () => {
    await Promise.all([recordDailyVisit(headers(), {}), recordDailyVisit(headers(), {})]);
    const jobs = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      depth: 0,
      where: { taskSlug: { equals: 'badge-event' } },
      limit: 100,
    });
    const visits = jobs.docs.filter((job) => {
      const input: unknown = job.input;
      const event: unknown =
        input && typeof input === 'object' ? Reflect.get(input, 'event') : null;
      return (
        event &&
        typeof event === 'object' &&
        Reflect.get(event, 'userId') === userId() &&
        Reflect.get(event, 'type') === 'DailyVisit'
      );
    });
    expect(visits).toHaveLength(1);
    for (const job of visits) await payload.jobs.runByID({ id: job.id, overrideAccess: true });
    const xp = await payload.find({
      collection: 'xpEvents',
      overrideAccess: true,
      where: { user: { equals: userId() }, type: { equals: 'dailyVisit' } },
    });
    expect(xp.docs.map((event) => event.amount)).toEqual([2]);
    await expect(saveLeaderboardPrivacy(new Headers(), { optOut: true })).rejects.toMatchObject({
      status: 401,
    });
  });
});
