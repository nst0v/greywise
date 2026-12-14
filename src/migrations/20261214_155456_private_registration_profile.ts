import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_users_gender" AS ENUM('male', 'female', 'unspecified');
  ALTER TABLE "users" ADD COLUMN "birth_date" varchar;
  ALTER TABLE "users" ADD COLUMN "instagram" varchar;
  ALTER TABLE "users" ADD COLUMN "gender" "enum_users_gender";
  CREATE INDEX "users_birth_date_idx" ON "users" USING btree ("birth_date");
  CREATE INDEX "users_instagram_idx" ON "users" USING btree ("instagram");
  CREATE INDEX "users_gender_idx" ON "users" USING btree ("gender");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX "users_birth_date_idx";
  DROP INDEX "users_instagram_idx";
  DROP INDEX "users_gender_idx";
  ALTER TABLE "users" DROP COLUMN "birth_date";
  ALTER TABLE "users" DROP COLUMN "instagram";
  ALTER TABLE "users" DROP COLUMN "gender";
  DROP TYPE "public"."enum_users_gender";
  `);
}
