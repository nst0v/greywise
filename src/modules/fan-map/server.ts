import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';
import { getSitePolicy } from '@/modules/settings/runtime';

import { pinChange, pinGroups } from './schema';

import type { FanMapState } from './schema';
import type { ForumDb } from '@/modules/forum/transaction';

async function requireFanMap() {
  if (!(await getSitePolicy()).features.fans) throw new AuthError('forbidden', 404);
}

async function mapState(db: ForumDb, viewerId?: number): Promise<FanMapState> {
  // The result is a histogram of occupied cells on a fixed grid. Never send account IDs.
  const result = await db.execute(sql`
    SELECT p.lat, p.lng, p.color, count(*)::int AS count, bool_or(p.user_id = ${viewerId ?? 0}) AS mine
    FROM fan_map_pins p JOIN users u ON u.id = p.user_id
    WHERE u.deleted_at IS NULL AND u.anonymized_at IS NULL AND u.banned_at IS NULL
      AND (u.shadow_banned_at IS NULL OR p.user_id = ${viewerId ?? 0})
    GROUP BY p.lat, p.lng, p.color ORDER BY p.lat, p.lng, p.color
  `);
  const groups = pinGroups.parse(result.rows);
  const own = groups.find((item) => item.mine);
  return {
    signedIn: viewerId !== undefined,
    own: own ? { lat: own.lat, lng: own.lng, color: own.color } : null,
    pins: groups.map(({ lat, lng, color, count }) => ({ lat, lng, color, count })),
  };
}

export async function getFanMap(headers: Headers): Promise<FanMapState> {
  await requireFanMap();
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const active = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt;
  return mapState(payload.db.drizzle, active ? user.id : undefined);
}

export async function saveFanMapPin(headers: Headers, input: unknown): Promise<FanMapState> {
  await requireFanMap();
  const change = pinChange.safeParse(input);
  if (!change.success) throw new AuthError('validation', 400);
  const { pin } = change.data;
  // The user lock serializes changes with account deletion and concurrent tabs.
  return forumTransaction(headers, async ({ user, db }) => {
    if (pin) {
      if (!canWriteForum(user)) throw new AuthError('forbidden', 403);
      // A client from before the palette may still move an existing pin.
      const color = 'color' in pin ? pin.color : null;
      await db.execute(sql`
        INSERT INTO fan_map_pins (user_id, lat, lng, color)
        VALUES (${user.id}, ${pin.lat}, ${pin.lng}, ${color ?? sql`DEFAULT`})
        ON CONFLICT (user_id) DO UPDATE
        SET lat = excluded.lat, lng = excluded.lng, color = coalesce(${color}, fan_map_pins.color)
      `);
    } else {
      await db.execute(sql`DELETE FROM fan_map_pins WHERE user_id = ${user.id}`);
    }
    return mapState(db, user.id);
  });
}
