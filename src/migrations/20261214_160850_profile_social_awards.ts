import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { socialBadges } from '../modules/badges/catalog';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const handles = {
    InstagramHandleAdded: sql`u.instagram`,
    TelegramHandleAdded: sql`u.telegram_handle`,
  };
  for (const { code, title, description, rarity, criteria } of socialBadges) {
    const rule = JSON.stringify(criteria);
    const type = criteria.event;
    // The initial catalog migration can already have inserted these entries on a fresh install.
    await db.execute(sql`
      WITH added AS (
        INSERT INTO badges (code, rarity, criteria, is_secret, is_active)
        VALUES (${code}, ${rarity}, ${rule}::jsonb, false, true)
        ON CONFLICT (code) DO NOTHING RETURNING id
      )
      INSERT INTO badges_locales (_parent_id, _locale, title, description)
      SELECT id, 'ru'::_locales, ${title[0]}, ${description[0]} FROM added
      UNION ALL
      SELECT id, 'uk'::_locales, ${title[1]}, ${description[1]} FROM added
    `);

    // Only the milestone is persistent. No contact details are copied to the ledger.
    const eligible = sql`
      SELECT u.id, u.demo, u.id::text || ${`:${type}:users:`} || u.id::text AS event_key
      FROM users u WHERE u.deleted_at IS NULL AND u.anonymized_at IS NULL AND u.banned_at IS NULL
        AND nullif(btrim(${handles[type]}), '') IS NOT NULL
    `;
    await db.execute(sql`
      INSERT INTO badge_events (user_id, key, type, subject_collection, subject_id, occurred_at, data, demo)
      SELECT id, event_key, ${type}, 'users', id::text, now(), '{}'::jsonb, demo
      FROM (${eligible}) AS members
      ON CONFLICT (key) DO NOTHING
    `);
    await db.execute(sql`
      INSERT INTO user_badges (badge_id, user_id, awarded_at, source_key, demo)
      SELECT b.id, m.id, now(), 'engine', m.demo
      FROM (${eligible}) AS m
      JOIN badge_events e ON e.key = m.event_key AND e.user_id = m.id
      JOIN badges b ON b.code = ${code} AND b.is_active AND b.criteria = ${rule}::jsonb
      WHERE e.type = ${type} AND e.revoked_at IS NULL
      ON CONFLICT (badge_id, user_id) DO NOTHING
    `);
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Retain earned awards, profile pins and artist edits on application rollback.
  await db.execute(sql`SELECT 1`);
}
