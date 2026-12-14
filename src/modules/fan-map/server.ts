import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { getPayloadClient } from '@/lib/payload';
import { unsafeProfileText } from '@/modules/account/profile-safety';
import { safetyIds } from '@/modules/account/safety-policy';
import { AuthError } from '@/modules/auth/errors';
import { canWriteForum } from '@/modules/forum/policy';
import { forumTransaction } from '@/modules/forum/transaction';
import { getSitePolicy } from '@/modules/settings/runtime';

import { pinChange, pinGroups, pinPage } from './schema';

import type { FanMapState, pinLookup, PinPage } from './schema';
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
  // Read only the caller's private editor fields alongside the anonymous histogram.
  const result = await db.execute(sql`
    SELECT p.lat, p.lng, p.color, count(*)::int AS count,
      max(p.description) FILTER (WHERE p.user_id = ${viewer?.id ?? null}) AS "ownDescription",
      bool_or(p.show_author) FILTER (WHERE p.user_id = ${viewer?.id ?? null}) AS "ownShowAuthor"
    FROM fan_map_pins p JOIN users u ON u.id = p.user_id
    WHERE ${visiblePins(viewer)}
    GROUP BY p.lat, p.lng, p.color ORDER BY p.lat, p.lng, p.color
  `);
  const groups = pinGroups.parse(result.rows);
  const own = groups.find((item) => item.ownShowAuthor !== null);
  const state: FanMapState = {
    signedIn: Boolean(viewer),
    own: own ? { lat: own.lat, lng: own.lng, color: own.color } : null,
    pins: groups.map(({ lat, lng, color, count }) => ({ lat, lng, color, count })),
  };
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

export async function getPinPage(
  headers: Headers,
  query: z.infer<typeof pinLookup>,
): Promise<PinPage> {
  const { db, viewer } = await reader(headers);
  const limit = 5;
  const result = await db.execute(sql`
    SELECT CASE WHEN p.show_author THEN u.nickname END AS nickname, p.description, p.color
    FROM fan_map_pins p JOIN users u ON u.id = p.user_id
    WHERE p.lat = ${query.lat} AND p.lng = ${query.lng} AND ${visiblePins(viewer)}
    ORDER BY p.user_id LIMIT ${limit + 1} OFFSET ${(query.page - 1) * limit}
  `);
  return pinPage.parse({ items: result.rows.slice(0, limit), hasMore: result.rows.length > limit });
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
      await db.execute(sql`
        INSERT INTO fan_map_pins (user_id, lat, lng, color, description, show_author)
        VALUES (${user.id}, ${pin.lat}, ${pin.lng}, ${color ?? sql`DEFAULT`},
                ${story?.description ?? ''}, ${story?.showAuthor ?? false})
        ON CONFLICT (user_id) DO UPDATE
        SET lat = excluded.lat, lng = excluded.lng, color = coalesce(${color}, fan_map_pins.color)
          ${story ? sql`, description = excluded.description, show_author = excluded.show_author` : sql``}
      `);
    } else {
      await db.execute(sql`DELETE FROM fan_map_pins WHERE user_id = ${user.id}`);
    }
    return mapState(db, user);
  });
}
