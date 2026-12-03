import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "_albums_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_tracks_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_videos_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_gallery_albums_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_gallery_items_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_events_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_posts_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_post_categories_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_news_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_faqs_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_reels_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_courses_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_product_categories_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_products_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_forum_categories_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_contests_v" ADD COLUMN "autosave" boolean;
  ALTER TABLE "_announcements_v" ADD COLUMN "autosave" boolean;
  CREATE INDEX "_albums_v_autosave_idx" ON "_albums_v" USING btree ("autosave");
  CREATE INDEX "_tracks_v_autosave_idx" ON "_tracks_v" USING btree ("autosave");
  CREATE INDEX "_videos_v_autosave_idx" ON "_videos_v" USING btree ("autosave");
  CREATE INDEX "_gallery_albums_v_autosave_idx" ON "_gallery_albums_v" USING btree ("autosave");
  CREATE INDEX "_gallery_items_v_autosave_idx" ON "_gallery_items_v" USING btree ("autosave");
  CREATE INDEX "_events_v_autosave_idx" ON "_events_v" USING btree ("autosave");
  CREATE INDEX "_posts_v_autosave_idx" ON "_posts_v" USING btree ("autosave");
  CREATE INDEX "_post_categories_v_autosave_idx" ON "_post_categories_v" USING btree ("autosave");
  CREATE INDEX "_news_v_autosave_idx" ON "_news_v" USING btree ("autosave");
  CREATE INDEX "_pages_v_autosave_idx" ON "_pages_v" USING btree ("autosave");
  CREATE INDEX "_faqs_v_autosave_idx" ON "_faqs_v" USING btree ("autosave");
  CREATE INDEX "_reels_v_autosave_idx" ON "_reels_v" USING btree ("autosave");
  CREATE INDEX "_courses_v_autosave_idx" ON "_courses_v" USING btree ("autosave");
  CREATE INDEX "_product_categories_v_autosave_idx" ON "_product_categories_v" USING btree ("autosave");
  CREATE INDEX "_products_v_autosave_idx" ON "_products_v" USING btree ("autosave");
  CREATE INDEX "_forum_categories_v_autosave_idx" ON "_forum_categories_v" USING btree ("autosave");
  CREATE INDEX "_contests_v_autosave_idx" ON "_contests_v" USING btree ("autosave");
  CREATE INDEX "_announcements_v_autosave_idx" ON "_announcements_v" USING btree ("autosave");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "_albums_v_autosave_idx";
  DROP INDEX "_tracks_v_autosave_idx";
  DROP INDEX "_videos_v_autosave_idx";
  DROP INDEX "_gallery_albums_v_autosave_idx";
  DROP INDEX "_gallery_items_v_autosave_idx";
  DROP INDEX "_events_v_autosave_idx";
  DROP INDEX "_posts_v_autosave_idx";
  DROP INDEX "_post_categories_v_autosave_idx";
  DROP INDEX "_news_v_autosave_idx";
  DROP INDEX "_pages_v_autosave_idx";
  DROP INDEX "_faqs_v_autosave_idx";
  DROP INDEX "_reels_v_autosave_idx";
  DROP INDEX "_courses_v_autosave_idx";
  DROP INDEX "_product_categories_v_autosave_idx";
  DROP INDEX "_products_v_autosave_idx";
  DROP INDEX "_forum_categories_v_autosave_idx";
  DROP INDEX "_contests_v_autosave_idx";
  DROP INDEX "_announcements_v_autosave_idx";
  ALTER TABLE "_albums_v" DROP COLUMN "autosave";
  ALTER TABLE "_tracks_v" DROP COLUMN "autosave";
  ALTER TABLE "_videos_v" DROP COLUMN "autosave";
  ALTER TABLE "_gallery_albums_v" DROP COLUMN "autosave";
  ALTER TABLE "_gallery_items_v" DROP COLUMN "autosave";
  ALTER TABLE "_events_v" DROP COLUMN "autosave";
  ALTER TABLE "_posts_v" DROP COLUMN "autosave";
  ALTER TABLE "_post_categories_v" DROP COLUMN "autosave";
  ALTER TABLE "_news_v" DROP COLUMN "autosave";
  ALTER TABLE "_pages_v" DROP COLUMN "autosave";
  ALTER TABLE "_faqs_v" DROP COLUMN "autosave";
  ALTER TABLE "_reels_v" DROP COLUMN "autosave";
  ALTER TABLE "_courses_v" DROP COLUMN "autosave";
  ALTER TABLE "_product_categories_v" DROP COLUMN "autosave";
  ALTER TABLE "_products_v" DROP COLUMN "autosave";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "autosave";
  ALTER TABLE "_contests_v" DROP COLUMN "autosave";
  ALTER TABLE "_announcements_v" DROP COLUMN "autosave";`);
}
