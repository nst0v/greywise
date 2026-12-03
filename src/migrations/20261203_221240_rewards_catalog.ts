import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

import { seedBadgeCatalog } from '../modules/badges/seed';

export async function up({ payload, req, db }: MigrateUpArgs): Promise<void> {
  await seedBadgeCatalog(payload, req);
  await db.execute(sql`UPDATE xp_events SET occurred_at=created_at WHERE occurred_at IS NULL`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Keep the artist's catalog and earned awards when reverting the reward engine.
  await db.execute(sql`SELECT 1`);
}
