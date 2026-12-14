import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { anonymizeAccount } from '@/modules/account/lifecycle';
import { getFanMap, saveFanMapPin } from '@/modules/fan-map/server';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from '../helpers/auth-session';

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
    context: { skipPasswordBreachCheck: true },
    depth: 0,
    data: userFactory('ru', marker + ids.length),
  });
  ids.push(user.id);
  const session = await issueFixtureSession(payload, user, false, new Headers());
  const headers = new Headers({
    origin: env.NEXT_PUBLIC_SITE_URL,
    cookie: session.cookie.split(';')[0] ?? '',
  });
  return { id: user.id, headers };
}

beforeAll(async () => {
  payload = await getPayloadClient();
}, 30_000);
afterAll(async () => {
  if (!payload) return;
  try {
    for (const id of ids)
      await payload.delete({ collection: 'users', id, overrideAccess: true, depth: 0 });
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
    expect(await getFanMap(first.headers)).toEqual({ ...before, signedIn: true });
    const saved = await saveFanMapPin(first.headers, { pin: { lat: 50.45, lng: 30.52 } });
    expect(saved.own).toEqual(point);
    expect((await getFanMap(second.headers)).own).toBeNull();
    await saveFanMapPin(second.headers, { pin: point });
    const shared = await getFanMap(guest);
    expect(shared.pins).toContainEqual({ ...point, count: countAt(before, point) + 2 });
    expect(shared.own).toBeNull();
    const moved = await saveFanMapPin(first.headers, { pin: { lat: -11, lng: 82 } });
    expect(countAt(moved, point)).toBe(countAt(before, point) + 1);
    expect((await getFanMap(first.headers)).own).toEqual({ lat: -11, lng: 82, color: 'red' });
    await saveFanMapPin(first.headers, { pin: null });
    expect((await saveFanMapPin(first.headers, { pin: null })).own).toBeNull();
    expect((await getFanMap(second.headers)).own).toEqual(point);
    await saveFanMapPin(second.headers, { pin: null });
    expect(await getFanMap(guest)).toEqual(before);
  }, 30_000);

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
    await expect(
      payload.db.drizzle.execute(
        sql`INSERT INTO fan_map_pins (user_id, lat, lng) VALUES (${id}, 0, 0)`,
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
    const pin: ColoredPin = { lat: 52.5, lng: 14, color: 'violet' };
    await saveFanMapPin(headers, { pin });
    await payload.db.drizzle.execute(
      sql`UPDATE users SET shadow_banned_at = now() WHERE id = ${id}`,
    );
    expect(await getFanMap(guest)).toEqual(before);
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
