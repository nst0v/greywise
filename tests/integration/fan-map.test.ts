import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { up as migrateMapMedal } from '@/migrations/20261214_134700_fan_map_medal';
import { anonymizeAccount } from '@/modules/account/lifecycle';
import { setSafetyPreference } from '@/modules/account/safety';
import { backfillMapMedals } from '@/modules/badges/map-backfill';
import { getBadgeState } from '@/modules/badges/read';
import { getFanMap, getPinPage, saveFanMapPin } from '@/modules/fan-map/server';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';
import { clearMapRewards } from '../helpers/clear-map-rewards';

import type { ColoredPin, FanMapState } from '@/modules/fan-map/schema';
import type { Payload } from 'payload';

let payload: Payload;
const ids: number[] = [];
const marker = Date.now() % 1_000_000_000;
const guest = new Headers();
async function member() {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true, badgesInternal: true },
    depth: 0,
    data: userFactory('ru', marker + ids.length),
  });
  ids.push(user.id);
  const session = await issueFixtureSession(payload, user, false, new Headers());
  const headers = new Headers({
    origin: env.NEXT_PUBLIC_SITE_URL,
    cookie: session.cookie.split(';')[0] ?? '',
  });
  return { id: user.id, nickname: user.nickname, headers };
}

beforeAll(async () => {
  payload = await getPayloadClient();
}, 30_000);
afterAll(async () => {
  if (!payload) return;
  try {
    await clearMapRewards(payload, ids);
    for (const id of ids)
      await payload.delete({
        collection: 'users',
        id,
        overrideAccess: true,
        depth: 0,
        context: { badgesInternal: true },
      });
  } finally {
    await payload.destroy();
  }
}, 30_000);

function countAt(state: FanMapState, point: ColoredPin) {
  return (
    state.pins.find(
      ({ lat, lng, color }) => lat === point.lat && lng === point.lng && color === point.color,
    )?.count ?? 0
  );
}

describe('fan map on PostgreSQL', () => {
  it('backfills existing pins once and keeps demo ownership, artist edits and revocations', async () => {
    const req = await createLocalReq({}, payload);
    await payload.db.drizzle.transaction(async (db) => {
      // No live tables, public sequences or actual member data are used by this migration test.
      await db.execute(sql`
        SET LOCAL search_path = pg_temp;
        CREATE DOMAIN pg_temp._locales AS public._locales;
        CREATE TEMP TABLE users (
          id integer PRIMARY KEY, demo boolean DEFAULT false,
          deleted_at date, anonymized_at date, banned_at date
        ) ON COMMIT DROP;
        CREATE TEMP TABLE fan_map_pins (user_id integer PRIMARY KEY) ON COMMIT DROP;
        CREATE TEMP TABLE badges (
          id serial PRIMARY KEY, code text UNIQUE, rarity text, criteria jsonb,
          is_secret boolean, is_active boolean
        ) ON COMMIT DROP;
        CREATE TEMP TABLE badges_locales (
          _parent_id integer REFERENCES badges, _locale _locales, title text, description text,
          PRIMARY KEY (_parent_id, _locale)
        ) ON COMMIT DROP;
        CREATE TEMP TABLE badge_events (
          user_id integer, key text UNIQUE, type text, subject_collection text, subject_id text,
          occurred_at timestamptz, revoked_at timestamptz, data jsonb, demo boolean
        ) ON COMMIT DROP;
        CREATE TEMP TABLE user_badges (
          badge_id integer, user_id integer, awarded_at timestamptz, source_key text,
          revoked_at timestamptz, demo boolean, PRIMARY KEY (badge_id, user_id)
        ) ON COMMIT DROP;
        INSERT INTO users (id) SELECT generate_series(1,6);
        INSERT INTO fan_map_pins SELECT generate_series(1,5);
        UPDATE users SET demo = true WHERE id=2;
        UPDATE users SET deleted_at = current_date WHERE id=3;
        UPDATE users SET anonymized_at = current_date WHERE id=4;
        UPDATE users SET banned_at = current_date WHERE id=5;
      `);
      await migrateMapMedal({ db, req, payload });
      const translations = async () =>
        (
          await db.execute(sql`
          SELECT l.title FROM badges_locales l JOIN badges b ON b.id=l._parent_id
          WHERE b.code='map-heart' ORDER BY l._locale::text
        `)
        ).rows;
      expect(await translations()).toEqual([
        { title: 'Сердце на карте' },
        { title: 'Серце на мапі' },
      ]);
      await db.execute(sql`
        INSERT INTO fan_map_pins VALUES (6);
      `);
      await backfillMapMedals(db, 'demo');
      expect(
        (await db.execute(sql`SELECT user_id FROM badge_events WHERE user_id=6`)).rows,
      ).toEqual([]);
      await db.execute(sql`
        DELETE FROM fan_map_pins WHERE user_id=6;
        UPDATE user_badges SET revoked_at=now() WHERE user_id=1;
        UPDATE badges_locales SET title='Власна назва' WHERE _locale::text='uk';
      `);
      await migrateMapMedal({ db, req, payload });
      expect(await translations()).toEqual([
        { title: 'Сердце на карте' },
        { title: 'Власна назва' },
      ]);
      expect(
        (
          await db.execute(sql`
        SELECT e.user_id, e.data, e.demo, a.demo AS award_demo, a.revoked_at IS NOT NULL AS revoked
        FROM badge_events e FULL JOIN user_badges a USING (user_id)
        ORDER BY e.user_id
      `)
        ).rows,
      ).toEqual([
        { user_id: 1, data: {}, demo: false, award_demo: false, revoked: true },
        { user_id: 2, data: {}, demo: true, award_demo: true, revoked: false },
      ]);
      await db.execute(sql`
        UPDATE badges SET is_active=false;
        INSERT INTO fan_map_pins VALUES (6);
      `);
      await migrateMapMedal({ db, req, payload });
      expect((await db.execute(sql`SELECT user_id FROM user_badges WHERE user_id=6`)).rows).toEqual(
        [],
      );
      await db.execute(sql`DROP TABLE pg_temp.badges_locales; DROP DOMAIN pg_temp._locales;`);
    });
  });

  it('earns a private map medal once and keeps it through edits, removal and replacement', async () => {
    const { headers, id } = await member();
    const pin: ColoredPin = { lat: 31, lng: 4, color: 'teal' };
    const story = { pin, showAuthor: false, description: 'Мы смотрим вместе.' };
    const reward = async () => {
      const { xp, badges } = await getBadgeState(headers, 'ru');
      const medal = badges.find((badge) => badge.code === 'map-heart');
      const facts = await payload.db.drizzle.execute(sql`
        SELECT key, subject_collection, subject_id, data, revoked_at
        FROM badge_events WHERE user_id=${id} AND type='FanMapPinPlaced'
      `);
      return { xp, medal, facts: facts.rows };
    };
    const before = await reward();
    expect(before).toMatchObject({ medal: { locked: true, awardId: null }, facts: [] });
    await expect(saveFanMapPin(guest, story)).rejects.toMatchObject({ status: 401 });
    await expect(saveFanMapPin(headers, { ...story, rewardEarned: true })).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      saveFanMapPin(headers, { ...story, description: 'person@example.invalid' }),
    ).rejects.toMatchObject({ status: 422 });
    await payload.db.drizzle.execute(
      sql`UPDATE users SET muted_until=now()+interval '1 day' WHERE id=${id}`,
    );
    await expect(saveFanMapPin(headers, story)).rejects.toMatchObject({ status: 403 });
    await payload.db.drizzle.execute(sql`UPDATE users SET muted_until=NULL WHERE id=${id}`);
    await saveFanMapPin(headers, { pin: null });
    expect(await reward()).toEqual(before);
    expect(await saveFanMapPin(headers, story)).toMatchObject({ rewardEarned: true });
    const earned = await reward();
    expect(earned).toMatchObject({
      xp: before.xp,
      medal: { locked: false, awardId: expect.any(Number), progress: { current: 1, target: 1 } },
    });
    expect(earned.facts).toEqual([
      {
        key: `${id}:FanMapPinPlaced:users:${id}`,
        subject_collection: 'users',
        subject_id: String(id),
        data: {},
        revoked_at: null,
      },
    ]);
    expect(await getFanMap(guest)).not.toHaveProperty('rewardEarned');
    await saveFanMapPin(headers, { ...story, pin: { ...pin, color: 'blue', lat: 32 } });
    await saveFanMapPin(headers, { pin: null });
    expect(await getFanMap(headers)).toMatchObject({ own: null, rewardEarned: true });
    expect(await reward()).toEqual(earned);
    await saveFanMapPin(headers, story);
    expect(await reward()).toEqual(earned);
    await saveFanMapPin(headers, { pin: null });
    await payload.db.drizzle.execute(sql`
      UPDATE user_badges SET revoked_at=now() WHERE id=${earned.medal?.awardId} AND user_id=${id}
    `);
    expect(await getFanMap(headers)).toMatchObject({ rewardUnavailable: true });
    await saveFanMapPin(headers, story);
    expect((await reward()).medal).toMatchObject({ locked: true, awardId: null });
    await saveFanMapPin(headers, { pin: null });
  }, 30_000);

  it('only accepts changes by the current account and returns anonymous groups', async () => {
    const first = await member();
    const second = await member();
    const point: ColoredPin = { lat: 50.5, lng: 30.5, color: 'red' };
    const before = await getFanMap(guest);
    expect(before).toMatchObject({ signedIn: false, own: null });
    await expect(saveFanMapPin(guest, { pin: point })).rejects.toMatchObject({ status: 401 });
    await expect(
      saveFanMapPin(first.headers, { pin: point, userId: second.id }),
    ).rejects.toMatchObject({ status: 400 });
    const emptyProfile = { nickname: first.nickname, description: '', showAuthor: true };
    expect(before).not.toHaveProperty('profile');
    expect(await getFanMap(first.headers)).toEqual({
      ...before,
      signedIn: true,
      profile: emptyProfile,
    });
    const saved = await saveFanMapPin(first.headers, { pin: { lat: 50.45, lng: 30.52 } });
    expect(saved.own).toEqual(point);
    expect(saved.profile).toEqual({ ...emptyProfile, showAuthor: false });
    expect((await getFanMap(second.headers)).own).toBeNull();
    await saveFanMapPin(second.headers, { pin: point });
    const shared = await getFanMap(guest);
    expect(shared.pins).toContainEqual({ ...point, count: countAt(before, point) + 2 });
    expect(shared.own).toBeNull();
    const moved = await saveFanMapPin(first.headers, { pin: { lat: -11, lng: 82 } });
    expect(countAt(moved, point)).toBe(countAt(before, point) + 1);
    expect((await getFanMap(first.headers)).own).toEqual({ lat: -11, lng: 82, color: 'red' });
    await saveFanMapPin(first.headers, { pin: null });
    expect(await saveFanMapPin(first.headers, { pin: null })).toMatchObject({
      own: null,
      profile: emptyProfile,
    });
    expect((await getFanMap(second.headers)).own).toEqual(point);
    await saveFanMapPin(second.headers, { pin: null });
    expect(await getFanMap(guest)).toEqual(before);
  }, 30_000);

  it('uses the account nickname only by explicit choice and keeps notes off the world map', async () => {
    const { headers, nickname } = await member();
    const pin: ColoredPin = { lat: -71.5, lng: -72, color: 'blue' };
    const query = { lat: pin.lat, lng: pin.lng, page: 1 };
    const description = 'Слухаю дорогою на навчання';
    const input = { pin, showAuthor: true, description };
    const item = { nickname, color: pin.color, description };
    await expect(saveFanMapPin(headers, { ...input, nickname: 'guest' })).rejects.toMatchObject({
      status: 400,
    });
    const saved = await saveFanMapPin(headers, input);
    expect(saved.profile).toEqual({ nickname, showAuthor: true, description });
    expect(saved.pins).toContainEqual({ ...pin, count: 1 });
    expect(await getPinPage(guest, query)).toEqual({ items: [item], hasMore: false });
    expect(JSON.stringify(await getFanMap(guest))).not.toContain(description);
    await expect(
      saveFanMapPin(headers, { ...input, description: 'person@example.invalid' }),
    ).rejects.toMatchObject({ status: 422 });
    expect(await getPinPage(guest, query)).toEqual({ items: [item], hasMore: false });
    const moved = await saveFanMapPin(headers, { pin: { lat: -72, lng: pin.lng } });
    expect(moved.profile).toEqual(saved.profile);
    expect((await getPinPage(guest, query)).items).toEqual([]);
    expect((await getPinPage(guest, { ...query, lat: -72 })).items).toEqual([item]);
    await saveFanMapPin(headers, { ...input, showAuthor: false });
    expect((await getPinPage(guest, query)).items).toEqual([{ ...item, nickname: null }]);
    expect((await getFanMap(headers)).profile).toEqual({
      nickname,
      description,
      showAuthor: false,
    });
    await saveFanMapPin(headers, { ...input, showAuthor: false, description: '' });
    expect((await getPinPage(guest, query)).items).toEqual([
      { ...item, nickname: null, description: '' },
    ]);
    await saveFanMapPin(headers, { pin: null });
    expect((await getPinPage(guest, query)).items).toEqual([]);
  }, 30_000);

  it('paginates exact cells and groups while keeping blocked anonymous authors private', async () => {
    const query = { lat: -79, lng: 11.5, page: 1 };
    const neighbor = { lat: -78.5, lng: 12 };
    const group = { cells: [query, neighbor], page: 1 };
    const pin: ColoredPin = { lat: query.lat, lng: query.lng, color: 'violet' };
    const first = await member();
    const viewer = await member();
    const story = { pin, description: '', showAuthor: true };
    await saveFanMapPin(first.headers, story);
    const names = [first.nickname];
    for (let i = 1; i < 6; i++) {
      const author = await member();
      await saveFanMapPin(author.headers, story);
      names.push(author.nickname);
    }
    const page = await getPinPage(guest, query);
    expect(page.hasMore).toBe(true);
    expect(page.items.map(({ nickname }) => nickname)).toEqual(names.slice(0, 5));
    const last = await getPinPage(guest, { ...query, page: 2 });
    expect(last.hasMore).toBe(false);
    expect(last.items.map(({ nickname }) => nickname)).toEqual(names.slice(5));
    const signed = {
      pin: { ...neighbor, color: 'blue' },
      description: 'Здесь слушаем вместе.',
      showAuthor: true,
    };
    await saveFanMapPin(viewer.headers, signed);
    const cluster = await getPinPage(guest, group);
    expect(cluster.items).toHaveLength(5);
    expect(cluster.hasMore).toBe(true);
    expect(cluster.items[0]).toEqual({
      ...signed.pin,
      nickname: viewer.nickname,
      description: signed.description,
    });
    const clusterEnd = await getPinPage(guest, { ...group, page: 2 });
    expect(clusterEnd.hasMore).toBe(false);
    expect(clusterEnd.items.map(({ nickname }) => nickname)).toEqual(names.slice(4));
    await saveFanMapPin(viewer.headers, { pin: { ...pin, lat: neighbor.lat } });
    expect((await getPinPage(guest, { ...group, page: 2 })).items).toHaveLength(1);
    await saveFanMapPin(viewer.headers, { pin: null });
    await setSafetyPreference(
      viewer.headers,
      { id: first.id, active: true, locale: 'ru' },
      'block',
    );
    expect((await getPinPage(viewer.headers, query)).items.map((item) => item.nickname)).toEqual(
      names.slice(1),
    );
    expect(countAt(await getFanMap(viewer.headers), pin)).toBe(5);
    expect((await getPinPage(viewer.headers, group)).hasMore).toBe(false);
    await saveFanMapPin(first.headers, { ...story, showAuthor: false });
    expect(await getPinPage(viewer.headers, query)).toEqual(await getPinPage(guest, query));
    expect(await getPinPage(viewer.headers, group)).toEqual(await getPinPage(guest, group));
    expect(countAt(await getFanMap(viewer.headers), pin)).toBe(6);
    await setSafetyPreference(
      viewer.headers,
      { id: first.id, active: false, locale: 'ru' },
      'block',
    );
  }, 60_000);

  it('groups coincident colors separately and preserves a selection on legacy moves', async () => {
    const first = await member();
    const second = await member();
    const pink: ColoredPin = { lat: 22.5, lng: 13, color: 'pink' };
    const teal: ColoredPin = { ...pink, color: 'teal' };
    const before = await getFanMap(guest);
    await saveFanMapPin(first.headers, { pin: pink });
    await saveFanMapPin(second.headers, { pin: pink });
    const updated = await saveFanMapPin(first.headers, { pin: teal });
    expect(updated.own).toEqual(teal);
    expect((await getFanMap(second.headers)).own).toEqual(pink);
    const shared = await getFanMap(guest);
    expect(shared.pins).toContainEqual({ ...teal, count: countAt(before, teal) + 1 });
    expect(shared.pins).toContainEqual({ ...pink, count: countAt(before, pink) + 1 });
    expect(shared.own).toBeNull();
    await expect(
      saveFanMapPin(first.headers, { pin: { ...teal, color: 'invalid' } }),
    ).rejects.toMatchObject({ status: 400 });
    const moved = await saveFanMapPin(first.headers, { pin: { lat: 9, lng: 85 } });
    expect(moved.own).toEqual({ lat: 9, lng: 85, color: 'teal' });
    expect(countAt(moved, teal)).toBe(countAt(before, teal));
    await saveFanMapPin(first.headers, { pin: null });
    await saveFanMapPin(second.headers, { pin: null });
    expect(await getFanMap(guest)).toEqual(before);
  }, 30_000);

  it('serializes competing writes and enforces the grid and unique owner in SQL', async () => {
    const { headers, id } = await member();
    const points = [
      { lat: 32, lng: -8, color: 'gold' },
      { lat: 16.5, lng: 30, color: 'blue' },
    ];
    const updates = await Promise.all(points.map((pin) => saveFanMapPin(headers, { pin })));
    expect(updates.map((item) => item.own)).toEqual(points);
    const result = await payload.db.drizzle.execute(
      sql`SELECT lat, lng, color FROM fan_map_pins WHERE user_id = ${id}`,
    );
    expect(result.rows).toHaveLength(1);
    expect(points).toContainEqual(result.rows[0]);
    const earned = await payload.db.drizzle.execute(sql`
      SELECT n.payload FROM user_badges a JOIN badges b ON b.id=a.badge_id
      JOIN notifications n ON n.user_id=a.user_id AND n.dedupe_key='badge:' || a.id::text
      WHERE a.user_id=${id} AND b.code='map-heart' AND a.revoked_at IS NULL
    `);
    expect(earned.rows).toEqual([
      { payload: { awardId: expect.any(Number), href: '/fans/badges' } },
    ]);
    await expect(
      payload.db.drizzle.execute(
        sql`INSERT INTO fan_map_pins (user_id, lat, lng) VALUES (${id}, 0, 0)`,
      ),
    ).rejects.toThrow();
    await expect(
      payload.db.drizzle.execute(
        sql`UPDATE fan_map_pins SET description=repeat('a',141) WHERE user_id = ${id}`,
      ),
    ).rejects.toThrow();
    await expect(
      payload.db.drizzle.execute(sql`UPDATE fan_map_pins SET color='green' WHERE user_id = ${id}`),
    ).rejects.toThrow();
    await expect(
      payload.db.drizzle.execute(sql`UPDATE fan_map_pins SET lat=1.23 WHERE user_id = ${id}`),
    ).rejects.toThrow();
    await expect(
      payload.db.drizzle.execute(sql`UPDATE fan_map_pins SET lng=181 WHERE user_id = ${id}`),
    ).rejects.toThrow();
  }, 30_000);

  it('hides restricted accounts and permits a muted member to remove their pin', async () => {
    const { id, headers } = await member();
    const before = await getFanMap(guest);
    const pin: ColoredPin = { lat: -90, lng: -180, color: 'violet' };
    const query = { lat: pin.lat, lng: pin.lng, page: 1 };
    const directory = { cells: 'all', page: 1 } as const;
    const initial = await getPinPage(guest, directory);
    const publicPage = await getPinPage(guest, query);
    await saveFanMapPin(headers, { pin, showAuthor: false, description: 'Слушаю с друзьями.' });
    expect((await getPinPage(guest, directory)).items[0]).toEqual({
      ...pin,
      nickname: null,
      description: 'Слушаю с друзьями.',
    });
    await payload.db.drizzle.execute(
      sql`UPDATE users SET shadow_banned_at = now() WHERE id = ${id}`,
    );
    expect(await getFanMap(guest)).toEqual(before);
    expect(await getPinPage(guest, directory)).toEqual(initial);
    expect(await getPinPage(guest, query)).toEqual(publicPage);
    expect((await getFanMap(headers)).own).toEqual(pin);
    await payload.db.drizzle.execute(
      sql`UPDATE users SET shadow_banned_at = NULL, muted_until = now() + interval '1 day' WHERE id = ${id}`,
    );
    await expect(saveFanMapPin(headers, { pin })).rejects.toMatchObject({ status: 403 });
    expect((await saveFanMapPin(headers, { pin: null })).own).toBeNull();
    await payload.db.drizzle.execute(sql`UPDATE users SET muted_until = NULL WHERE id = ${id}`);
    await saveFanMapPin(headers, { pin });
    await payload.db.drizzle.execute(sql`UPDATE users SET banned_at = now() WHERE id = ${id}`);
    expect(await getFanMap(guest)).toEqual(before);
    expect(await getPinPage(guest, query)).toEqual(publicPage);
    await expect(saveFanMapPin(headers, { pin })).rejects.toMatchObject({ status: 401 });
  }, 30_000);

  it('hides a deleted account immediately and erases its pin during anonymization', async () => {
    const { id, headers } = await member();
    const before = await getFanMap(guest);
    await saveFanMapPin(headers, { pin: { lat: 0, lng: 0 } });
    const deletedAt = new Date(Date.now() - 31 * 86400000).toISOString();
    await payload.db.drizzle.execute(
      sql`UPDATE users SET deleted_at = ${deletedAt} WHERE id = ${id}`,
    );
    expect(await getFanMap(guest)).toEqual(before);
    await anonymizeAccount(payload, { userId: id, deletedAt });
    expect(
      (
        await payload.db.drizzle.execute(
          sql`SELECT user_id FROM fan_map_pins WHERE user_id = ${id}`,
        )
      ).rows,
    ).toHaveLength(0);
  }, 30_000);
});
