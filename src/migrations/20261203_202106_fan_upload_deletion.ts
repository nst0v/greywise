import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "fan_uploads" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  CREATE INDEX "fan_uploads_deleted_at_idx" ON "fan_uploads" USING btree ("deleted_at");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "fan_uploads_deleted_at_idx";
  ALTER TABLE "fan_uploads" DROP COLUMN "deleted_at";`);
}
