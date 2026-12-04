import { sql } from '@payloadcms/db-postgres';

import { defaultWordFilters } from '../modules/moderation/seed';
import { moderationTemplatesSeed } from '../modules/safety/seed';

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE word_filters ALTER COLUMN severity SET DEFAULT 'flag';
    UPDATE reports SET priority_rank=1,priority='urgent' WHERE reason IN ('hate','harassment');`);
  for (const filter of defaultWordFilters)
    await db.execute(sql`INSERT INTO word_filters(locale,pattern,kind,severity,category)
      SELECT ${filter.locale},${filter.pattern},${filter.kind},${filter.severity},${filter.category}
      WHERE NOT EXISTS (SELECT 1 FROM word_filters WHERE locale=${filter.locale} AND pattern=${filter.pattern})`);
  for (const copy of moderationTemplatesSeed) {
    const existing = await db.execute(
      sql`SELECT id FROM moderation_templates_locales WHERE _locale='ru' AND title=${copy.ru.title} LIMIT 1`,
    );
    if (existing.rows.length) continue;
    const inserted = await db.execute(
      sql`INSERT INTO moderation_templates DEFAULT VALUES RETURNING id`,
    );
    const row = inserted.rows[0];
    if (!row || typeof row.id !== 'number') throw new Error('Moderation template ID unavailable');
    for (const locale of ['ru', 'uk'] as const)
      await db.execute(sql`INSERT INTO moderation_templates_locales(_parent_id,_locale,title,body)
        VALUES(${row.id},${locale},${copy[locale].title},${copy[locale].body})`);
  }
}
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE word_filters ALTER COLUMN severity SET DEFAULT 'review'`);
  // Retain owner-editable filters and replies when rolling back application code.
}
