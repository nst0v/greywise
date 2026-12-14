import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { mapHeartBadge } from './catalog';

import type { BadgeDb } from './store';

export async function backfillMapMedals(db: BadgeDb, scope: 'demo' | 'all') {
  const owners = sql`
    SELECT u.id, u.demo, u.id::text || ':FanMapPinPlaced:users:' || u.id::text AS event_key
    FROM fan_map_pins p JOIN users u ON u.id = p.user_id
    WHERE u.deleted_at IS NULL AND u.anonymized_at IS NULL AND u.banned_at IS NULL
      ${scope === 'all' ? sql`` : sql`AND u.demo IS TRUE`}
  `;
  // Pins have no creation timestamp. Record only the fact of participation, at backfill time.
  await db.execute(sql`
    INSERT INTO badge_events (user_id, key, type, subject_collection, subject_id, occurred_at, data, demo)
    SELECT id, event_key, 'FanMapPinPlaced', 'users', id::text, now(), '{}'::jsonb, demo
    FROM (${owners}) AS owners
    ON CONFLICT (key) DO NOTHING
  `);

  // Respect custom criteria, disabled badges, revocations and existing profile pins.
  await db.execute(sql`
    INSERT INTO user_badges (badge_id, user_id, awarded_at, source_key, demo)
    SELECT b.id, o.id, now(), 'engine', o.demo
    FROM (${owners}) AS o
    JOIN badge_events e ON e.key = o.event_key AND e.user_id = o.id
    JOIN badges b ON b.code = ${mapHeartBadge.code} AND b.is_active
      AND b.criteria = ${JSON.stringify(mapHeartBadge.criteria)}::jsonb
    WHERE e.type = 'FanMapPinPlaced' AND e.revoked_at IS NULL
    ON CONFLICT (badge_id, user_id) DO NOTHING
  `);
}
