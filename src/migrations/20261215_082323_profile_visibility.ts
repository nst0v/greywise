import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "users" ADD COLUMN "privacy_show_instagram" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_telegram_handle" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_birth_date" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_gender" boolean DEFAULT false;
  CREATE INDEX "users_privacy_privacy_show_instagram_idx" ON "users" USING btree ("privacy_show_instagram");
  CREATE INDEX "users_privacy_privacy_show_telegram_handle_idx" ON "users" USING btree ("privacy_show_telegram_handle");
  CREATE INDEX "users_privacy_privacy_show_birth_date_idx" ON "users" USING btree ("privacy_show_birth_date");
  CREATE INDEX "users_privacy_privacy_show_gender_idx" ON "users" USING btree ("privacy_show_gender");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "users_privacy_privacy_show_instagram_idx";
  DROP INDEX "users_privacy_privacy_show_telegram_handle_idx";
  DROP INDEX "users_privacy_privacy_show_birth_date_idx";
  DROP INDEX "users_privacy_privacy_show_gender_idx";
  ALTER TABLE "users" DROP COLUMN "privacy_show_instagram";
  ALTER TABLE "users" DROP COLUMN "privacy_show_telegram_handle";
  ALTER TABLE "users" DROP COLUMN "privacy_show_birth_date";
  ALTER TABLE "users" DROP COLUMN "privacy_show_gender";
  `);
}
