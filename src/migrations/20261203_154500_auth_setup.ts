import { sql } from '@payloadcms/db-postgres';

import ru from '../../messages/ru/legal.json';
import uk from '../../messages/uk/legal.json';

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE users SET _verified=true WHERE id IN (
      SELECT parent_id FROM users_roles WHERE value::text IN ('admin','artist','moderator')
    );
    ALTER TABLE users ADD CONSTRAINT users_session_version_valid
      CHECK (session_version >= 0 AND session_version = trunc(session_version) AND session_version <= 9007199254740991);
  `);
  // Historical migrations must use their own schema, before newer collection fields exist.
  for (const [key, section] of [
    ['personal-data-consent', 'personalData'],
    ['community-rules', 'rules'],
  ] as const) {
    const result =
      await db.execute(sql`INSERT INTO pages (key, status, _status, document_version, lawyer_review_required, published_at, min_level)
      VALUES (${key}, 'published', 'published', '2026-12-03', true, now(), 0)
      ON CONFLICT (key) DO NOTHING RETURNING id`);
    const row: unknown = result.rows[0];
    const id = row && typeof row === 'object' && 'id' in row ? row.id : undefined;
    if (typeof id !== 'number') continue;
    for (const [order, locale] of (['ru', 'uk'] as const).entries()) {
      const copy = { ru, uk }[locale][section];
      const body = {
        root: {
          type: 'root',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: [
            {
              type: 'paragraph',
              version: 1,
              direction: null,
              format: '',
              indent: 0,
              children: [
                {
                  type: 'text',
                  version: 1,
                  detail: 0,
                  format: 0,
                  mode: 'normal',
                  style: '',
                  text: copy.body,
                },
              ],
            },
          ],
        },
      };
      await db.execute(
        sql`INSERT INTO pages_locales (_parent_id, _locale, title, slug, body) VALUES (${id}, ${locale}, ${copy.title}, ${key}, ${JSON.stringify(body)}::jsonb)`,
      );
      await db.execute(
        sql`INSERT INTO pages_available_locales ("order", parent_id, value) VALUES (${order + 1}, ${id}, ${locale})`,
      );
    }
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_session_version_valid`);
}
