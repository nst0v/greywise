import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { mapHeartBadge } from '../modules/badges/catalog';
import { backfillMapMedals } from '../modules/badges/map-backfill';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const { code, title, description, rarity } = mapHeartBadge;
  const criteria = JSON.stringify(mapHeartBadge.criteria);
  // A fresh install may already have the entry from the initial catalog migration.
  await db.execute(sql`
    WITH added AS (
      INSERT INTO badges (code, rarity, criteria, is_secret, is_active)
      VALUES (${code}, ${rarity}, ${criteria}::jsonb, false, true)
      ON CONFLICT (code) DO NOTHING RETURNING id
    )
    INSERT INTO badges_locales (_parent_id, _locale, title, description)
    SELECT id, 'ru'::_locales, ${title[0]}, ${description[0]} FROM added
    UNION ALL
    SELECT id, 'uk'::_locales, ${title[1]}, ${description[1]} FROM added
  `);

  await backfillMapMedals(db, 'all');
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Keep the artist's catalog and earned medals on application rollback.
  await db.execute(sql`SELECT 1`);
}
