import { sql, type MigrateUpArgs } from '@payloadcms/db-postgres';

// Historical data migrations use the current Local API, which adds trash filters.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "albums" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_albums_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_tracks_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_videos_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "gallery_albums" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_gallery_albums_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "gallery_items" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_gallery_items_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "post_categories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_post_categories_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "faqs" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_faqs_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "reels" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_reels_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_courses_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_product_categories_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_products_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "forum_categories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_forum_categories_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "contests" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_contests_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;`);
}

// Keep compatibility columns until their owning tables are removed by the base migration.
export async function down(): Promise<void> {}
