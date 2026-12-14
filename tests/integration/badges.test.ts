import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { up as migrateFashion } from '@/migrations/20261214_111522_fashion_awards';
import { up as migrateSocial } from '@/migrations/20261214_160850_profile_social_awards';
import { updateProfile } from '@/modules/account/service';
import { fashionBadges } from '@/modules/badges/catalog';
import { processBadgeEvent, reevaluateBadges, revokeBadgeSubject } from '@/modules/badges/engine';
import { badgeFactsForSource } from '@/modules/badges/source';
import { awardWeeklyCommenter, previousUtcWeek } from '@/modules/badges/weekly';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { seedForumCategories } from '@/modules/forum/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';

import type { BadgeInput } from '@/modules/badges/schemas';
import type { Payload } from 'payload';

let payload: Payload;
const userIds: number[] = [];
const badgeIds: number[] = [];
const threadIds: number[] = [];
const postIds: number[] = [];
let badgeId = 0;
const run = Date.now();
const user = (index: number) => {
  const id = userIds[index];
  if (!id) throw new Error('Missing fixture user');
  return id;
};
const event = (
  id: string,
  type: BadgeInput['type'] = 'PostCreated',
  userId = user(0),
  extra: Partial<BadgeInput> = {},
): BadgeInput => ({
  key: `${run}:${userId}:${type}:${id}`,
  userId,
  type,
  subjectCollection: 'threads',
  subjectId: id,
  occurredAt: '2026-12-01T12:00:00.000Z',
  ...extra,
});
async function snapshot(userId: number) {
  const xp = await payload.find({
    collection: 'xpEvents',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    sort: 'eventKey',
    where: { user: { equals: userId } },
    select: { eventKey: true, amount: true, revokedAt: true },
  });
  const awards = await payload.find({
    collection: 'userBadges',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    sort: 'badge',
    where: { user: { equals: userId } },
    select: { badge: true, revokedAt: true },
  });
  const member = await payload.findByID({
    collection: 'users',
    id: userId,
    overrideAccess: true,
    depth: 0,
  });
  return {
    xp: member.xp,
    rows: xp.docs.map((row) => ({
      key: row.eventKey,
      amount: row.amount,
      revoked: Boolean(row.revokedAt),
    })),
    badges: awards.docs.map((row) => ({ badge: row.badge, revoked: Boolean(row.revokedAt) })),
  };
}
beforeAll(async () => {
  payload = await getPayloadClient();
  for (let index = 0; index < 5; index++) {
    const member = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true, badgesInternal: true },
      data: { ...userFactory('ru', (run + index) % 1_000_000_000, 'fan'), _verified: true },
    });
    userIds.push(member.id);
  }
  const badge = await payload.create({
    collection: 'badges',
    overrideAccess: true,
    locale: 'ru',
    data: {
      code: `fixture-${run}`,
      title: 'Разговор начался',
      rarity: 'common',
      criteria: { type: 'counter', event: 'PostCreated', threshold: 1 },
    },
  });
  badgeId = badge.id;
  badgeIds.push(badge.id);
  await seedForumCategories(payload);
}, 60000);
afterAll(async () => {
  if (!payload) return;
  for (const id of postIds)
    await payload.delete({ collection: 'posts_forum', id, overrideAccess: true });
  for (const id of threadIds)
    await payload.delete({ collection: 'threads', id, overrideAccess: true });
  await payload.db.drizzle.execute(
    sql`DELETE FROM user_badges WHERE user_id IN (${sql.join(
      userIds.map((id) => sql`${id}`),
      sql`,`,
    )})`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM xp_events WHERE user_id IN (${sql.join(
      userIds.map((id) => sql`${id}`),
      sql`,`,
    )})`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM badge_events WHERE user_id IN (${sql.join(
      userIds.map((id) => sql`${id}`),
      sql`,`,
    )})`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM payload_jobs WHERE task_slug::text LIKE 'badge-%' AND (input->>'recordId' IN (${sql.join(
      userIds.map((id) => sql`${String(id)}`),
      sql`,`,
    )}) OR input->>'ownerId' IN (${sql.join(
      userIds.map((id) => sql`${String(id)}`),
      sql`,`,
    )}))`,
  );
  for (const id of badgeIds)
    await payload.delete({ collection: 'badges', id, overrideAccess: true });
  const recipientIds = sql.join(
    userIds.map((id) => sql`${id}`),
    sql`, `,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM notification_deliveries WHERE notification_id IN (SELECT id FROM notifications WHERE user_id IN (${recipientIds}))`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM payload_jobs WHERE task_slug='notification-deliver' AND input->>'notificationId' IN (SELECT id::text FROM notifications WHERE user_id IN (${recipientIds}))`,
  );
  await payload.db.drizzle.execute(
    sql`DELETE FROM notifications WHERE user_id IN (${recipientIds})`,
  );
  for (const id of userIds) await payload.delete({ collection: 'users', id, overrideAccess: true });
  await payload.destroy();
}, 60000);

describe('transactional badge engine', () => {
  it('awards each social handle immediately on signup or profile save without storing it in the ledger', async () => {
    const member = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: { ...userFactory('uk', run % 1_000_000_000), instagram: 'private.ig' },
    });
    userIds.push(member.id);
    const headers = new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
    const result = await issueFixtureSession(payload, member, false, headers);
    headers.set('cookie', result.cookie.split(';')[0] ?? '');
    const awards = async () =>
      (
        await payload.db.drizzle.execute(sql`
      SELECT a.id, b.code, e.data, e.key, u.xp::int AS xp
      FROM user_badges a JOIN users u ON u.id = a.user_id
      JOIN badges b ON b.id = a.badge_id
      JOIN badge_events e ON e.user_id = u.id AND e.type = b.criteria->>'event'
      WHERE a.user_id = ${member.id} AND a.revoked_at IS NULL AND e.revoked_at IS NULL
        AND b.code IN ('linked-telegram', 'linked-instagram')
      ORDER BY b.code
    `)
      ).rows;
    const instagram = await awards();
    expect(instagram).toEqual([
      {
        id: expect.any(Number),
        code: 'linked-instagram',
        xp: 0,
        key: `${member.id}:InstagramHandleAdded:users:${member.id}`,
        data: {},
      },
    ]);
    await expect(
      updateProfile(new Headers(), { telegramHandle: 'private_tg' }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      updateProfile(headers, { telegramHandle: 'https://t.me/invalid' }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await awards()).toEqual(instagram);
    await updateProfile(headers, { telegramHandle: '@private_tg' });
    const both = await awards();
    expect(both).toEqual([
      ...instagram,
      {
        id: expect.any(Number),
        code: 'linked-telegram',
        xp: 0,
        key: `${member.id}:TelegramHandleAdded:users:${member.id}`,
        data: {},
      },
    ]);
    await updateProfile(headers, { telegramHandle: '', instagram: '' });
    expect(await awards()).toEqual(both);
    await updateProfile(headers, { telegramHandle: 'new_private_tg', instagram: 'private.ig' });
    expect(await awards()).toEqual(both);
  });

  it('backfills social badges without changing earlier grants, revocations or translations', async () => {
    const req = await createLocalReq({}, payload);
    await payload.db.drizzle.transaction(async (db) => {
      await db.execute(sql`
        SET LOCAL search_path = pg_temp;
        CREATE DOMAIN pg_temp._locales AS public._locales;
        CREATE TEMP TABLE badges (
          id serial PRIMARY KEY, code text UNIQUE, rarity text, criteria jsonb,
          is_secret boolean, is_active boolean
        ) ON COMMIT DROP;
        CREATE TEMP TABLE badges_locales (
          _parent_id integer REFERENCES badges, _locale _locales, title text, description text,
          PRIMARY KEY (_parent_id, _locale)
        ) ON COMMIT DROP;
        CREATE TEMP TABLE users (
          id integer, instagram text, telegram_handle text, deleted_at timestamp, banned_at timestamp,
          anonymized_at timestamp, demo boolean DEFAULT false
        ) ON COMMIT DROP;
        CREATE TEMP TABLE badge_events (
          user_id integer, key text UNIQUE, type text, subject_collection text, subject_id text,
          occurred_at timestamp, revoked_at timestamp, data jsonb, demo boolean
        ) ON COMMIT DROP;
        CREATE TEMP TABLE user_badges (
          badge_id integer, user_id integer, awarded_at timestamp, source_key text, demo boolean,
          revoked_at timestamp, UNIQUE (badge_id, user_id)
        ) ON COMMIT DROP;
        INSERT INTO users (id, instagram, telegram_handle, banned_at) VALUES
          (1, 'private.ig', 'private_tg', NULL), (2, NULL, '   ', NULL), (3, 'hidden', NULL, now());
      `);
      await migrateSocial({ db, payload, req });
      await db.execute(sql`
        UPDATE badges_locales SET title = 'Зміна' WHERE _locale::text = 'uk';
        UPDATE user_badges SET revoked_at = now() WHERE badge_id IN
          (SELECT id FROM badges WHERE code = 'linked-telegram');
        UPDATE badges SET is_active = false WHERE code = 'linked-instagram';
        INSERT INTO users (id, instagram) VALUES (4, 'private.ig2');
      `);
      await migrateSocial({ db, payload, req });
      expect(
        (
          await db.execute(sql`
        SELECT a.user_id, b.code, a.revoked_at IS NOT NULL AS revoked, l.title
        FROM user_badges a JOIN badges b ON a.badge_id = b.id
        JOIN badges_locales l ON b.id = l._parent_id WHERE l._locale::text = 'uk'
        ORDER BY b.code
      `)
        ).rows,
      ).toEqual([
        { user_id: 1, code: 'linked-instagram', revoked: false, title: 'Зміна' },
        { user_id: 1, code: 'linked-telegram', revoked: true, title: 'Зміна' },
      ]);
      await db.execute(sql`DROP TABLE pg_temp.badges_locales; DROP DOMAIN pg_temp._locales;`);
    });
  });
  it('installs both fashion translations once and preserves the artist’s edits', async () => {
    const req = await createLocalReq({}, payload);
    await payload.db.drizzle.transaction(async (db) => {
      // Isolate both migration runs from the working catalog and its sequences.
      await db.execute(sql`
        SET LOCAL search_path = pg_temp;
        CREATE DOMAIN pg_temp._locales AS public._locales;
        CREATE DOMAIN pg_temp.enum_badges_rarity AS public.enum_badges_rarity;
        CREATE TEMP TABLE badges (
          id serial PRIMARY KEY, code text UNIQUE, rarity enum_badges_rarity, criteria jsonb,
          is_secret boolean, is_active boolean
        ) ON COMMIT DROP;
        CREATE TEMP TABLE badges_locales (
          _parent_id integer REFERENCES badges, _locale _locales, title text, description text,
          PRIMARY KEY (_parent_id, _locale)
        ) ON COMMIT DROP;
      `);
      await migrateFashion({ db, payload, req });
      const read = async () => {
        const result = await db.execute(sql`
          SELECT b.id, b.code, b.criteria, b.is_active, l._locale, l.title, l.description
          FROM badges b JOIN badges_locales l ON b.id=l._parent_id ORDER BY b.id, l._locale
        `);
        return result.rows;
      };
      const translations = await read();
      expect(translations).toHaveLength(fashionBadges.length * 2);
      for (const badge of fashionBadges) {
        for (const [index, locale] of (['ru', 'uk'] as const).entries()) {
          expect(translations).toContainEqual(
            expect.objectContaining({
              code: badge.code,
              _locale: locale,
              title: badge.title[index],
              description: badge.description[index],
              criteria: badge.criteria,
              is_active: true,
            }),
          );
        }
      }
      await db.execute(sql`
        UPDATE badges SET is_active=false WHERE code='hermesovka';
        UPDATE badges_locales SET title='Власна назва' WHERE _locale::text='uk';
      `);
      const edited = await read();
      await migrateFashion({ db, payload, req });
      expect(await read()).toEqual(edited);
      await db.execute(sql`
        DROP TABLE pg_temp.badges_locales, pg_temp.badges;
        DROP DOMAIN pg_temp._locales, pg_temp.enum_badges_rarity;
      `);
    });
  });
  it('ignores a delayed reward job after its member was permanently removed', async () => {
    const missing = 2_000_000_000;
    await expect(
      processBadgeEvent(payload, event('removed-user', 'Registered', missing)),
    ).resolves.toEqual({ xp: 0 });
    await expect(
      revokeBadgeSubject(payload, 'users', missing, new Date().toISOString(), missing),
    ).resolves.toBeUndefined();
  });
  it('awards one unique badge and one XP receipt under concurrent delivery', async () => {
    const input = event('concurrent');
    await Promise.all([
      processBadgeEvent(payload, input),
      processBadgeEvent(payload, input),
      processBadgeEvent(payload, input),
    ]);
    const awards = await payload.count({
      collection: 'userBadges',
      overrideAccess: true,
      where: { badge: { equals: badgeId }, user: { equals: user(0) } },
    });
    expect(awards.totalDocs).toBe(1);
    const state = await snapshot(user(0));
    expect(state.xp).toBe(5);
    expect(state.rows).toHaveLength(1);
  });
  it('replays the same event stream to exactly the same persistent state', async () => {
    const stream = [
      event('one', 'PostCreated', user(1)),
      event('two', 'ReplyCreated', user(1)),
      event('visit', 'DailyVisit', user(1)),
      event('self', 'ReactionReceived', user(1), { actorId: user(1) }),
    ];
    for (const input of stream) await processBadgeEvent(payload, input);
    const first = await snapshot(user(1));
    for (const input of stream) await processBadgeEvent(payload, input);
    expect(await snapshot(user(1))).toEqual(first);
    expect(first.xp).toBe(10);
  });
  it('caps reaction receipts at twenty and all activity at 150 in PostgreSQL', async () => {
    for (let i = 0; i < 22; i++)
      await processBadgeEvent(
        payload,
        event(`reaction-${i}`, 'ReactionReceived', user(2), { actorId: user(0) }),
      );
    expect((await snapshot(user(2))).xp).toBe(20);
    await processBadgeEvent(payload, event('contest', 'ContestWon', user(2)));
    await processBadgeEvent(payload, event('vip', 'SubscriptionActivated', user(2)));
    expect((await snapshot(user(2))).xp).toBe(150);
  }, 60000);
  it('revokes XP and automatic badges when a real post is deleted and blocks delayed source grants', async () => {
    const category = (
      await payload.find({
        collection: 'forumCategories',
        overrideAccess: true,
        depth: 0,
        limit: 1,
      })
    ).docs[0];
    if (!category) throw new Error('Missing category fixture');
    const thread = await payload.create({
      collection: 'threads',
      overrideAccess: true,
      data: {
        status: 'visible',
        category: category.id,
        author: user(0),
        title: `Разговор ${run}`,
        body: forumLexicalBody('Слушаем песню вместе'),
        language: 'ru',
      },
    });
    threadIds.push(thread.id);
    const facts = await badgeFactsForSource(
      payload,
      'threads',
      thread.id,
      new Date().toISOString(),
    );
    for (const fact of facts) await processBadgeEvent(payload, fact);
    expect((await snapshot(user(0))).xp).toBe(10);
    await payload.delete({ collection: 'threads', id: thread.id, overrideAccess: true });
    threadIds.splice(threadIds.indexOf(thread.id), 1);
    await revokeBadgeSubject(payload, 'threads', thread.id, new Date().toISOString(), user(0));
    expect((await snapshot(user(0))).xp).toBe(5);
    expect(
      await badgeFactsForSource(payload, 'threads', thread.id, new Date().toISOString()),
    ).toEqual([]);
    for (const fact of facts) await processBadgeEvent(payload, fact);
    expect((await snapshot(user(0))).xp).toBe(5);
    await revokeBadgeSubject(payload, 'threads', 'concurrent');
    const state = await snapshot(user(0));
    expect(state.xp).toBe(0);
    expect(state.badges.find((award) => award.badge === badgeId)?.revoked).toBe(true);
  }, 60000);
  it('keeps purchase ranks permanent, sequential and unique across concurrent purchasers', async () => {
    const first = event('first-course', 'CoursePurchased', user(3));
    const second = event('first-vip', 'SubscriptionActivated', user(4));
    await Promise.all([processBadgeEvent(payload, first), processBadgeEvent(payload, second)]);
    const initial = await payload.find({
      collection: 'badgeEvents',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { key: { in: [first.key, second.key] } },
    });
    const ranks = initial.docs.map((row) =>
      row.data && typeof row.data === 'object' && !Array.isArray(row.data)
        ? row.data.purchaseRank
        : undefined,
    );
    expect(ranks.every((rank) => typeof rank === 'number' && rank > 0)).toBe(true);
    expect(new Set(ranks).size).toBe(2);
    await processBadgeEvent(payload, first);
    const later = event('later-vip', 'SubscriptionActivated', user(3), {
      data: { purchaseRank: 999999 },
    });
    await processBadgeEvent(payload, later);
    const receipt = await payload.find({
      collection: 'badgeEvents',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { key: { equals: later.key } },
    });
    const own = initial.docs.find((row) => row.key === first.key)?.data;
    expect(receipt.docs[0]?.data).toMatchObject({
      purchaseRank:
        own && typeof own === 'object' && !Array.isArray(own) ? own.purchaseRank : undefined,
    });
  });

  it('preserves a completed streak after a gap but revokes it when a qualifying visit is removed', async () => {
    const badge = await payload.create({
      collection: 'badges',
      overrideAccess: true,
      data: {
        code: `fixture-streak-${run}`,
        title: 'Два дня рядом',
        rarity: 'rare',
        criteria: { type: 'streak', event: 'DailyVisit', days: 2 },
      },
    });
    badgeIds.push(badge.id);
    for (const day of [10, 11])
      await processBadgeEvent(
        payload,
        event(`streak-${day}`, 'DailyVisit', user(3), {
          subjectCollection: 'visits',
          occurredAt: `2026-11-${day}T12:00:00.000Z`,
        }),
      );
    await reevaluateBadges(payload, user(3), '2026-11-11T13:00:00.000Z');
    await reevaluateBadges(payload, user(3), '2026-11-20T13:00:00.000Z');
    const award = () =>
      payload.find({
        collection: 'userBadges',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { badge: { equals: badge.id }, user: { equals: user(3) } },
      });
    expect((await award()).docs[0]?.revokedAt).toBeNull();
    await revokeBadgeSubject(payload, 'visits', 'streak-10', '2026-11-20T13:00:00.000Z');
    expect((await award()).docs[0]?.revokedAt).toBeTruthy();
  });

  it('awards the previous week leader once, breaks ties by permanent member number and excludes hidden replies', async () => {
    const now = new Date('2026-01-12T00:10:00.000Z');
    const week = previousUtcWeek(now);
    const category = (
      await payload.find({
        collection: 'forumCategories',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { _status: { equals: 'published' } },
      })
    ).docs[0];
    if (!category) throw new Error('Missing weekly category fixture');
    const thread = await payload.create({
      collection: 'threads',
      overrideAccess: true,
      context: { badgesInternal: true },
      data: {
        status: 'visible',
        category: category.id,
        author: user(3),
        title: `Неделя ${run}`,
        body: forumLexicalBody('Разговор недели'),
        language: 'ru',
      },
    });
    threadIds.push(thread.id);
    const topBadge = await payload.create({
      collection: 'badges',
      overrideAccess: true,
      data: {
        code: `fixture-weekly-${run}`,
        title: 'Голос недели',
        rarity: 'rare',
        criteria: { type: 'counter', event: 'TopCommenter', threshold: 1 },
      },
    });
    badgeIds.push(topBadge.id);
    let winningPostId = 0;
    for (const [author, status] of [
      [user(3), 'visible'],
      [user(4), 'visible'],
      [user(4), 'hidden'],
    ] as const) {
      const post = await payload.create({
        collection: 'posts_forum',
        overrideAccess: true,
        context: { badgesInternal: true },
        data: {
          thread: thread.id,
          author,
          status,
          depth: 0,
          body: forumLexicalBody('Слушаем песню'),
          createdAt: week.start,
        },
      });
      postIds.push(post.id);
      if (author === user(3)) winningPostId = post.id;
    }
    expect(await awardWeeklyCommenter(payload, now)).toBe(user(3));
    expect(await awardWeeklyCommenter(payload, now)).toBe(user(3));
    const awards = await payload.find({
      collection: 'userBadges',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { badge: { equals: topBadge.id } },
    });
    expect(awards.docs.map((award) => award.user)).toEqual([user(3)]);
    const facts = await payload.find({
      collection: 'badgeEvents',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { type: { equals: 'TopCommenter' }, subjectId: { equals: week.start.slice(0, 10) } },
    });
    expect(facts.totalDocs).toBe(1);
    await payload.delete({ collection: 'posts_forum', id: winningPostId, overrideAccess: true });
    postIds.splice(postIds.indexOf(winningPostId), 1);
    await revokeBadgeSubject(
      payload,
      'posts_forum',
      winningPostId,
      new Date().toISOString(),
      user(3),
    );
    const revoked = await payload.find({
      collection: 'userBadges',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { user: { equals: user(3) }, badge: { equals: topBadge.id } },
    });
    expect(revoked.docs[0]?.revokedAt).toBeTruthy();
    await awardWeeklyCommenter(payload, now);
    expect(
      (
        await payload.find({
          collection: 'badgeEvents',
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: {
            type: { equals: 'TopCommenter' },
            subjectId: { equals: week.start.slice(0, 10) },
          },
        })
      ).totalDocs,
    ).toBe(1);
  }, 60000);
});
