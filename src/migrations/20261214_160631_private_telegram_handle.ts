import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "users" ADD COLUMN "telegram_handle" varchar;
  CREATE INDEX "users_telegram_handle_idx" ON "users" USING btree ("telegram_handle");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "users_telegram_handle_idx";
  ALTER TABLE "users" DROP COLUMN "telegram_handle";
  `);
}
