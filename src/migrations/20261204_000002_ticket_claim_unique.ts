import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS ticket_codes_event_claimant_unique
    ON ticket_codes(event_id,claimed_by_id) WHERE claimed_by_id IS NOT NULL`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP INDEX IF EXISTS ticket_codes_event_claimant_unique`);
}
