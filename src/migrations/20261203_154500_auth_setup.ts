import { sql } from '@payloadcms/db-postgres';

import { seedLegalDocuments } from '../modules/content/seed-legal';

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE users SET _verified=true WHERE id IN (
      SELECT parent_id FROM users_roles WHERE value::text IN ('admin','artist','moderator')
    );
    ALTER TABLE users ADD CONSTRAINT users_session_version_valid
      CHECK (session_version >= 0 AND session_version = trunc(session_version) AND session_version <= 9007199254740991);
  `);
  await seedLegalDocuments(payload, req);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_session_version_valid`);
}
