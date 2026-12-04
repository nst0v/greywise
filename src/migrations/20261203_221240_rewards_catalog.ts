import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { badgeCatalog } from '../modules/badges/catalog';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // Historical migrations must not load newer collections or document-lock relationships.
  for (const entry of badgeCatalog) {
    const result = await db.execute(sql`
      INSERT INTO badges (code, rarity, criteria, is_secret, is_active)
      VALUES (${entry.code}, ${entry.rarity}, ${JSON.stringify(entry.criteria)}::jsonb, ${entry.isSecret ?? false}, true)
      ON CONFLICT (code) DO NOTHING RETURNING id
    `);
    const row: unknown = result.rows[0];
    const id = row && typeof row === 'object' && 'id' in row ? row.id : undefined;
    if (typeof id !== 'number') continue;
    for (const [index, locale] of (['ru', 'uk'] as const).entries()) {
      await db.execute(sql`
        INSERT INTO badges_locales (_parent_id, _locale, title, description)
        VALUES (${id}, ${locale}, ${entry.title[index]}, ${entry.description[index]})
      `);
    }
  }
  await db.execute(sql`UPDATE xp_events SET occurred_at=created_at WHERE occurred_at IS NULL`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Keep the artist's catalog and earned awards when reverting the reward engine.
  await db.execute(sql`SELECT 1`);
}
