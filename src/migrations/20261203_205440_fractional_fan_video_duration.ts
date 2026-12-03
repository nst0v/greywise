import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE fan_uploads DROP CONSTRAINT IF EXISTS fan_uploads_duration_sec_safe_integer;
    ALTER TABLE fan_uploads ADD CONSTRAINT fan_uploads_duration_sec_safe_number
      CHECK (duration_sec BETWEEN 0 AND 9007199254740991);
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Refuse rollback with fractional durations rather than rounding existing recordings.
  await db.execute(sql`
    ALTER TABLE fan_uploads DROP CONSTRAINT fan_uploads_duration_sec_safe_number;
    ALTER TABLE fan_uploads ADD CONSTRAINT fan_uploads_duration_sec_safe_integer
      CHECK (duration_sec = trunc(duration_sec) AND duration_sec BETWEEN -9007199254740991 AND 9007199254740991);
  `);
}
