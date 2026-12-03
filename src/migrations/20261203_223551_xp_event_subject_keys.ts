import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "user_type_subjectCollection_subjectId_idx";`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE UNIQUE INDEX "user_type_subjectCollection_subjectId_idx" ON "xp_events" USING btree ("user_id","type","subject_collection","subject_id");`);
}
