import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { emitDomainEvent } from '@/lib/events';
import { getPayloadClient } from '@/lib/payload';
import { unsafeProfileText } from '@/modules/account/profile-safety';
import { safetyIds } from '@/modules/account/safety-policy';
import { AuthError } from '@/modules/auth/errors';
import { mapHeartBadge } from '@/modules/badges/catalog';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';
import { getSitePolicy } from '@/modules/settings/runtime';

import { pinChange, pinDirectoryPage, pinGroups, pinPage } from './schema';

import type { FanMapState, PinDirectoryPage, pinLookup, PinPage } from './schema';
import type { ForumDb } from '@/modules/forum/transaction';
import type { User } from '@/payload-types';
import type { z } from 'zod';

type Viewer = Pick<User, 'id' | 'nickname' | 'blockedUsers'>;

async function requireFanMap() {
  if (!(await getSitePolicy()).features.fans) throw new AuthError('forbidden', 404);
}

async function reader(headers: Headers) {
  await requireFanMap();
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const viewer = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : undefined;
  return { db: payload.db.drizzle, viewer };
}

function visiblePins(viewer?: Viewer) {
  const blocked = safetyIds(viewer?.blockedUsers);
  // Hiding an anonymous pin when its author is blocked would reveal who placed it.
  const allowed = blocked.length
    ? sql`AND (NOT p.show_author OR p.user_id NOT IN (${sql.join(
        blocked.map((id) => sql`${id}`),
        sql`,`,
      )}))`
    : sql``;
  return sql`
    u.deleted_at IS NULL AND u.anonymized_at IS NULL AND u.banned_at IS NULL
    AND (u.shadow_banned_at IS NULL OR p.user_id = ${viewer?.id ?? null})
    ${allowed}
  `;
}

async function mapState(db: ForumDb, viewer?: Viewer): Promise<FanMapState> {
  // Return the reward status even when the map is empty. Never expose a hidden or revoked medal.
  const result = await db.execute(sql`
    WITH points AS (
      SELECT p.lat, p.lng, p.color, count(*)::int AS count,
        max(p.description) FILTER (WHERE p.user_id = ${viewer?.id ?? null}) AS "ownDescription",
        bool_or(p.show_author) FILTER (WHERE p.user_id = ${viewer?.id ?? null}) AS "ownShowAuthor"
      FROM fan_map_pins p JOIN users u ON u.id = p.user_id
      WHERE ${visiblePins(viewer)}
      GROUP BY p.lat, p.lng, p.color
    )
    SELECT coalesce(json_agg(points ORDER BY lat, lng, color), '[]'::json) AS pins,
      (SELECT CASE WHEN a.revoked_at IS NOT NULL THEN NULL
                   WHEN a.id IS NOT NULL THEN 'earned'
                   WHEN b.criteria = ${JSON.stringify(mapHeartBadge.criteria)}::jsonb THEN 'available'
              END
       FROM badges b
       LEFT JOIN user_badges a ON a.badge_id = b.id AND a.user_id = ${viewer?.id ?? null}
       WHERE b.code = ${mapHeartBadge.code} AND b.is_active AND b.is_secret IS NOT TRUE) AS reward
    FROM points
  `);
  const row = result.rows[0];
  const groups = pinGroups.parse(row?.pins);
  const own = groups.find((item) => item.ownShowAuthor !== null);
  const state: FanMapState = {
    signedIn: Boolean(viewer),
    own: own ? { lat: own.lat, lng: own.lng, color: own.color } : null,
    pins: groups.map(({ lat, lng, color, count }) => ({ lat, lng, color, count })),
  };
  if (row?.reward === 'earned') state.rewardEarned = true;
  else if (row?.reward !== 'available') state.rewardUnavailable = true;
  if (viewer)
    state.profile = {
      nickname: viewer.nickname,
      description: own?.ownDescription ?? '',
      showAuthor: own?.ownShowAuthor ?? true,
    };
  return state;
}

export async function getFanMap(headers: Headers): Promise<FanMapState> {
  const { db, viewer } = await reader(headers);
  return mapState(db, viewer);
}

type Lookup = z.infer<typeof pinLookup>;

function pinSelection(query: Lookup) {
  if ('lat' in query) return sql`AND p.lat = ${query.lat} AND p.lng = ${query.lng}`;
  if (query.cells === 'all') return sql``;
  // Match exact pairs on the position index. Nearby cells can belong to a different cluster.
  const pairs = query.cells.map(({ lat, lng }) => sql`(${lat}, ${lng})`);
  return sql`AND (p.lat, p.lng) IN (${sql.join(pairs, sql`,`)})`;
}

export async function getPinPage(
  headers: Headers,
  query: Lookup,
): Promise<PinPage | PinDirectoryPage> {
  const { db, viewer } = await reader(headers);
  const directory = 'cells' in query;
  const limit = 5;
  const result = await db.execute(sql`
    SELECT CASE WHEN p.show_author THEN u.nickname END AS nickname, p.description, p.color
      ${directory ? sql`, p.lat, p.lng` : sql``}
    FROM fan_map_pins p JOIN users u ON u.id = p.user_id
    WHERE ${visiblePins(viewer)} ${pinSelection(query)}
    ORDER BY ${directory ? sql`(p.description <> '') DESC, p.lat, p.lng,` : sql``} p.user_id
    LIMIT ${limit + 1} OFFSET ${(query.page - 1) * limit}
  `);
  const schema = directory ? pinDirectoryPage : pinPage;
  return schema.parse({ items: result.rows.slice(0, limit), hasMore: result.rows.length > limit });
}

export async function saveFanMapPin(headers: Headers, input: unknown): Promise<FanMapState> {
  await requireFanMap();
  const change = pinChange.safeParse(input);
  if (!change.success) throw new AuthError('validation', 400);
  const { pin } = change.data;
  const story = 'description' in change.data ? change.data : null;
  // The user lock serializes changes with account deletion and concurrent tabs.
  return forumTransaction(headers, async ({ user, db, payload, req }) => {
    if (pin) {
      if (!canWriteForum(user)) throw new AuthError('forbidden', 403);
      if (story?.description && (await unsafeProfileText(payload, req, { bio: story.description })))
        throw new AuthError('validation', 422);
      // Older clients move an existing pin without changing its color, text or attribution.
      const color = 'color' in pin ? pin.color : null;
      const key = `${user.id}:FanMapPinPlaced:users:${user.id}`;
      const saved = await db.execute(sql`
        INSERT INTO fan_map_pins (user_id, lat, lng, color, description, show_author)
        VALUES (${user.id}, ${pin.lat}, ${pin.lng}, ${color ?? sql`DEFAULT`},
                ${story?.description ?? ''}, ${story?.showAuthor ?? false})
        ON CONFLICT (user_id) DO UPDATE
        SET lat = excluded.lat, lng = excluded.lng, color = coalesce(${color}, fan_map_pins.color)
          ${story ? sql`, description = excluded.description, show_author = excluded.show_author` : sql``}
        RETURNING NOT EXISTS (SELECT 1 FROM badge_events WHERE key = ${key}) AS first
      `);
      // The milestone belongs to the account, even after removal. Keep all pin details out of it.
      if (saved.rows[0]?.first === true)
        await emitDomainEvent({
          type: 'FanMapPinPlaced',
          collection: 'users',
          id: user.id,
          operation: 'update',
          req,
          doc: { key, userId: user.id, occurredAt: new Date().toISOString() },
        });
    } else {
      await db.execute(sql`DELETE FROM fan_map_pins WHERE user_id = ${user.id}`);
    }
    return mapState(db, user);
  });
}
