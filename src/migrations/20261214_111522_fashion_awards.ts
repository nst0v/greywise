import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { fashionBadges } from '../modules/badges/catalog';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // Write both translations only for new records. Existing codes may belong to the artist.
  await db.execute(sql`
    WITH entries AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(fashionBadges)}::jsonb)
        AS item(code text, rarity enum_badges_rarity, criteria jsonb, title text[], description text[])
    ), added AS (
      INSERT INTO badges (code, rarity, criteria, is_secret, is_active)
      SELECT code, rarity, criteria, false, true FROM entries
      ON CONFLICT (code) DO NOTHING RETURNING id, code
    )
    INSERT INTO badges_locales (_parent_id, _locale, title, description)
    SELECT added.id, lang.locale, entries.title[lang.idx], entries.description[lang.idx]
    FROM added JOIN entries USING (code)
    CROSS JOIN (VALUES ('ru'::_locales, 1), ('uk'::_locales, 2)) AS lang(locale, idx)
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Retain earned awards, profile pins and artist edits on application rollback.
  await db.execute(sql`SELECT 1`);
}
