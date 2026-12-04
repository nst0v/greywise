import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   INSERT INTO short_links(slug,target_path,clicks) VALUES('music','/music',0),('club','/fans',0),('courses','/courses',0) ON CONFLICT(slug) DO NOTHING;
   CREATE TYPE "public"."enum_backup_reports_status" AS ENUM('completed', 'failed');
  CREATE TYPE "public"."enum_analytics_days_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_ad_requests_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_site_settings_ad_formats_currency" AS ENUM('EUR', 'RUB', 'UAH');
  ALTER TYPE "public"."enum_ad_requests_status" ADD VALUE IF NOT EXISTS 'replied' BEFORE 'reviewing';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'advertising-lead' BEFORE 'notification-publication';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'analytics-conversion' BEFORE 'notification-publication';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'analytics-retention' BEFORE 'notification-publication';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'advertising-lead' BEFORE 'notification-publication';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'analytics-conversion' BEFORE 'notification-publication';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'analytics-retention' BEFORE 'notification-publication';
  CREATE TABLE "backup_reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_backup_reports_status" NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"bytes" numeric,
  	"checksum" varchar,
  	"restore_tested_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "analytics_days" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"visitor_hash" varchar NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"locale" "enum_analytics_days_locale" NOT NULL,
  	"country" varchar DEFAULT '' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "analytics_visitors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"visitor_hash" varchar NOT NULL,
  	"account_hash" varchar,
  	"first_seen" timestamp(3) with time zone NOT NULL,
  	"last_seen" timestamp(3) with time zone NOT NULL,
  	"registered_at" timestamp(3) with time zone,
  	"vip_at" timestamp(3) with time zone,
  	"course_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "short_links_locales" (
  	"localized_target" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "site_settings_ad_formats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL,
  	"currency" "enum_site_settings_ad_formats_currency" NOT NULL
  );
  
  CREATE TABLE "site_settings_ad_formats_locales" (
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_ad_cases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"placeholder" boolean DEFAULT true
  );
  
  CREATE TABLE "site_settings_ad_cases_locales" (
  	"title" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "users" ADD COLUMN "totp_secret" varchar;
  ALTER TABLE "users" ADD COLUMN "totp_enabled" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "totp_last_counter" numeric;
  ALTER TABLE "users" ADD COLUMN "totp_recovery_hashes" jsonb;
  ALTER TABLE "media_locales" ADD COLUMN "caption" varchar;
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
  ALTER TABLE "ad_requests" ADD COLUMN "locale" "enum_ad_requests_locale" DEFAULT 'ru' NOT NULL;
  ALTER TABLE "ad_requests" ADD COLUMN "delivery_receipts" jsonb;
  ALTER TABLE "forum_categories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_forum_categories_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "contests" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_contests_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "announcements" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "backup_reports_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "analytics_days_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "analytics_visitors_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "maintenance_mode" boolean DEFAULT false;
  ALTER TABLE "site_settings_locales" ADD COLUMN "maintenance_message" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "audience_description" varchar;
  ALTER TABLE "short_links_locales" ADD CONSTRAINT "short_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."short_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_ad_formats" ADD CONSTRAINT "site_settings_ad_formats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_ad_formats_locales" ADD CONSTRAINT "site_settings_ad_formats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_ad_formats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_ad_cases" ADD CONSTRAINT "site_settings_ad_cases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_ad_cases_locales" ADD CONSTRAINT "site_settings_ad_cases_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_ad_cases"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "backup_reports_status_idx" ON "backup_reports" USING btree ("status");
  CREATE INDEX "backup_reports_completed_at_idx" ON "backup_reports" USING btree ("completed_at");
  CREATE INDEX "backup_reports_bytes_idx" ON "backup_reports" USING btree ("bytes");
  CREATE INDEX "backup_reports_checksum_idx" ON "backup_reports" USING btree ("checksum");
  CREATE INDEX "backup_reports_restore_tested_at_idx" ON "backup_reports" USING btree ("restore_tested_at");
  CREATE INDEX "backup_reports_updated_at_idx" ON "backup_reports" USING btree ("updated_at");
  CREATE INDEX "backup_reports_created_at_idx" ON "backup_reports" USING btree ("created_at");
  CREATE INDEX "analytics_days_visitor_hash_idx" ON "analytics_days" USING btree ("visitor_hash");
  CREATE INDEX "analytics_days_date_idx" ON "analytics_days" USING btree ("date");
  CREATE INDEX "analytics_days_locale_idx" ON "analytics_days" USING btree ("locale");
  CREATE INDEX "analytics_days_country_idx" ON "analytics_days" USING btree ("country");
  CREATE INDEX "analytics_days_updated_at_idx" ON "analytics_days" USING btree ("updated_at");
  CREATE INDEX "analytics_days_created_at_idx" ON "analytics_days" USING btree ("created_at");
  CREATE UNIQUE INDEX "visitorHash_date_locale_idx" ON "analytics_days" USING btree ("visitor_hash","date","locale");
  CREATE UNIQUE INDEX "analytics_visitors_visitor_hash_idx" ON "analytics_visitors" USING btree ("visitor_hash");
  CREATE UNIQUE INDEX "analytics_visitors_account_hash_idx" ON "analytics_visitors" USING btree ("account_hash");
  CREATE INDEX "analytics_visitors_first_seen_idx" ON "analytics_visitors" USING btree ("first_seen");
  CREATE INDEX "analytics_visitors_last_seen_idx" ON "analytics_visitors" USING btree ("last_seen");
  CREATE INDEX "analytics_visitors_registered_at_idx" ON "analytics_visitors" USING btree ("registered_at");
  CREATE INDEX "analytics_visitors_vip_at_idx" ON "analytics_visitors" USING btree ("vip_at");
  CREATE INDEX "analytics_visitors_course_at_idx" ON "analytics_visitors" USING btree ("course_at");
  CREATE INDEX "analytics_visitors_updated_at_idx" ON "analytics_visitors" USING btree ("updated_at");
  CREATE INDEX "analytics_visitors_created_at_idx" ON "analytics_visitors" USING btree ("created_at");
  CREATE INDEX "short_links_localized_target_idx" ON "short_links_locales" USING btree ("localized_target","_locale");
  CREATE UNIQUE INDEX "short_links_locales_locale_parent_id_unique" ON "short_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "short_links_locales_parent_id_idx" ON "short_links_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_ad_formats_order_idx" ON "site_settings_ad_formats" USING btree ("_order");
  CREATE INDEX "site_settings_ad_formats_parent_id_idx" ON "site_settings_ad_formats" USING btree ("_parent_id");
  CREATE INDEX "site_settings_ad_formats_amount_idx" ON "site_settings_ad_formats" USING btree ("amount");
  CREATE INDEX "site_settings_ad_formats_currency_idx" ON "site_settings_ad_formats" USING btree ("currency");
  CREATE INDEX "site_settings_ad_formats_title_idx" ON "site_settings_ad_formats_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "site_settings_ad_formats_locales_locale_parent_id_unique" ON "site_settings_ad_formats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_ad_formats_locales_parent_id_idx" ON "site_settings_ad_formats_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_ad_cases_order_idx" ON "site_settings_ad_cases" USING btree ("_order");
  CREATE INDEX "site_settings_ad_cases_parent_id_idx" ON "site_settings_ad_cases" USING btree ("_parent_id");
  CREATE INDEX "site_settings_ad_cases_placeholder_idx" ON "site_settings_ad_cases" USING btree ("placeholder");
  CREATE INDEX "site_settings_ad_cases_title_idx" ON "site_settings_ad_cases_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "site_settings_ad_cases_locales_locale_parent_id_unique" ON "site_settings_ad_cases_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_ad_cases_locales_parent_id_idx" ON "site_settings_ad_cases_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_backup_reports_fk" FOREIGN KEY ("backup_reports_id") REFERENCES "public"."backup_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_analytics_days_fk" FOREIGN KEY ("analytics_days_id") REFERENCES "public"."analytics_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_analytics_visitors_fk" FOREIGN KEY ("analytics_visitors_id") REFERENCES "public"."analytics_visitors"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_totp_secret_idx" ON "users" USING btree ("totp_secret");
  CREATE INDEX "users_totp_enabled_idx" ON "users" USING btree ("totp_enabled");
  CREATE INDEX "users_totp_last_counter_idx" ON "users" USING btree ("totp_last_counter");
  CREATE INDEX "albums_deleted_at_idx" ON "albums" USING btree ("deleted_at");
  CREATE INDEX "_albums_v_version_version_deleted_at_idx" ON "_albums_v" USING btree ("version_deleted_at");
  CREATE INDEX "tracks_deleted_at_idx" ON "tracks" USING btree ("deleted_at");
  CREATE INDEX "_tracks_v_version_version_deleted_at_idx" ON "_tracks_v" USING btree ("version_deleted_at");
  CREATE INDEX "videos_deleted_at_idx" ON "videos" USING btree ("deleted_at");
  CREATE INDEX "_videos_v_version_version_deleted_at_idx" ON "_videos_v" USING btree ("version_deleted_at");
  CREATE INDEX "gallery_albums_deleted_at_idx" ON "gallery_albums" USING btree ("deleted_at");
  CREATE INDEX "_gallery_albums_v_version_version_deleted_at_idx" ON "_gallery_albums_v" USING btree ("version_deleted_at");
  CREATE INDEX "gallery_items_deleted_at_idx" ON "gallery_items" USING btree ("deleted_at");
  CREATE INDEX "_gallery_items_v_version_version_deleted_at_idx" ON "_gallery_items_v" USING btree ("version_deleted_at");
  CREATE INDEX "events_deleted_at_idx" ON "events" USING btree ("deleted_at");
  CREATE INDEX "_events_v_version_version_deleted_at_idx" ON "_events_v" USING btree ("version_deleted_at");
  CREATE INDEX "posts_deleted_at_idx" ON "posts" USING btree ("deleted_at");
  CREATE INDEX "_posts_v_version_version_deleted_at_idx" ON "_posts_v" USING btree ("version_deleted_at");
  CREATE INDEX "post_categories_deleted_at_idx" ON "post_categories" USING btree ("deleted_at");
  CREATE INDEX "_post_categories_v_version_version_deleted_at_idx" ON "_post_categories_v" USING btree ("version_deleted_at");
  CREATE INDEX "news_deleted_at_idx" ON "news" USING btree ("deleted_at");
  CREATE INDEX "_news_v_version_version_deleted_at_idx" ON "_news_v" USING btree ("version_deleted_at");
  CREATE INDEX "pages_deleted_at_idx" ON "pages" USING btree ("deleted_at");
  CREATE INDEX "_pages_v_version_version_deleted_at_idx" ON "_pages_v" USING btree ("version_deleted_at");
  CREATE INDEX "faqs_deleted_at_idx" ON "faqs" USING btree ("deleted_at");
  CREATE INDEX "_faqs_v_version_version_deleted_at_idx" ON "_faqs_v" USING btree ("version_deleted_at");
  CREATE INDEX "reels_deleted_at_idx" ON "reels" USING btree ("deleted_at");
  CREATE INDEX "_reels_v_version_version_deleted_at_idx" ON "_reels_v" USING btree ("version_deleted_at");
  CREATE INDEX "courses_deleted_at_idx" ON "courses" USING btree ("deleted_at");
  CREATE INDEX "_courses_v_version_version_deleted_at_idx" ON "_courses_v" USING btree ("version_deleted_at");
  CREATE INDEX "product_categories_deleted_at_idx" ON "product_categories" USING btree ("deleted_at");
  CREATE INDEX "_product_categories_v_version_version_deleted_at_idx" ON "_product_categories_v" USING btree ("version_deleted_at");
  CREATE INDEX "products_deleted_at_idx" ON "products" USING btree ("deleted_at");
  CREATE INDEX "_products_v_version_version_deleted_at_idx" ON "_products_v" USING btree ("version_deleted_at");
  CREATE INDEX "ad_requests_locale_idx" ON "ad_requests" USING btree ("locale");
  CREATE INDEX "forum_categories_deleted_at_idx" ON "forum_categories" USING btree ("deleted_at");
  CREATE INDEX "_forum_categories_v_version_version_deleted_at_idx" ON "_forum_categories_v" USING btree ("version_deleted_at");
  CREATE INDEX "contests_deleted_at_idx" ON "contests" USING btree ("deleted_at");
  CREATE INDEX "_contests_v_version_version_deleted_at_idx" ON "_contests_v" USING btree ("version_deleted_at");
  CREATE INDEX "announcements_deleted_at_idx" ON "announcements" USING btree ("deleted_at");
  CREATE INDEX "_announcements_v_version_version_deleted_at_idx" ON "_announcements_v" USING btree ("version_deleted_at");
  CREATE INDEX "payload_locked_documents_rels_backup_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("backup_reports_id");
  CREATE INDEX "payload_locked_documents_rels_analytics_days_id_idx" ON "payload_locked_documents_rels" USING btree ("analytics_days_id");
  CREATE INDEX "payload_locked_documents_rels_analytics_visitors_id_idx" ON "payload_locked_documents_rels" USING btree ("analytics_visitors_id");
  CREATE INDEX "site_settings_maintenance_mode_idx" ON "site_settings" USING btree ("maintenance_mode");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "backup_reports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "analytics_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "analytics_visitors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "short_links_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_ad_formats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_ad_formats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_ad_cases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_ad_cases_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "backup_reports" CASCADE;
  DROP TABLE "analytics_days" CASCADE;
  DROP TABLE "analytics_visitors" CASCADE;
  DROP TABLE "short_links_locales" CASCADE;
  DROP TABLE "site_settings_ad_formats" CASCADE;
  DROP TABLE "site_settings_ad_formats_locales" CASCADE;
  DROP TABLE "site_settings_ad_cases" CASCADE;
  DROP TABLE "site_settings_ad_cases_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_backup_reports_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_analytics_days_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_analytics_visitors_fk";
  
  DROP INDEX "users_totp_secret_idx";
  DROP INDEX "users_totp_enabled_idx";
  DROP INDEX "users_totp_last_counter_idx";
  DROP INDEX "albums_deleted_at_idx";
  DROP INDEX "_albums_v_version_version_deleted_at_idx";
  DROP INDEX "tracks_deleted_at_idx";
  DROP INDEX "_tracks_v_version_version_deleted_at_idx";
  DROP INDEX "videos_deleted_at_idx";
  DROP INDEX "_videos_v_version_version_deleted_at_idx";
  DROP INDEX "gallery_albums_deleted_at_idx";
  DROP INDEX "_gallery_albums_v_version_version_deleted_at_idx";
  DROP INDEX "gallery_items_deleted_at_idx";
  DROP INDEX "_gallery_items_v_version_version_deleted_at_idx";
  DROP INDEX "events_deleted_at_idx";
  DROP INDEX "_events_v_version_version_deleted_at_idx";
  DROP INDEX "posts_deleted_at_idx";
  DROP INDEX "_posts_v_version_version_deleted_at_idx";
  DROP INDEX "post_categories_deleted_at_idx";
  DROP INDEX "_post_categories_v_version_version_deleted_at_idx";
  DROP INDEX "news_deleted_at_idx";
  DROP INDEX "_news_v_version_version_deleted_at_idx";
  DROP INDEX "pages_deleted_at_idx";
  DROP INDEX "_pages_v_version_version_deleted_at_idx";
  DROP INDEX "faqs_deleted_at_idx";
  DROP INDEX "_faqs_v_version_version_deleted_at_idx";
  DROP INDEX "reels_deleted_at_idx";
  DROP INDEX "_reels_v_version_version_deleted_at_idx";
  DROP INDEX "courses_deleted_at_idx";
  DROP INDEX "_courses_v_version_version_deleted_at_idx";
  DROP INDEX "product_categories_deleted_at_idx";
  DROP INDEX "_product_categories_v_version_version_deleted_at_idx";
  DROP INDEX "products_deleted_at_idx";
  DROP INDEX "_products_v_version_version_deleted_at_idx";
  DROP INDEX "ad_requests_locale_idx";
  DROP INDEX "forum_categories_deleted_at_idx";
  DROP INDEX "_forum_categories_v_version_version_deleted_at_idx";
  DROP INDEX "contests_deleted_at_idx";
  DROP INDEX "_contests_v_version_version_deleted_at_idx";
  DROP INDEX "announcements_deleted_at_idx";
  DROP INDEX "_announcements_v_version_version_deleted_at_idx";
  DROP INDEX "payload_locked_documents_rels_backup_reports_id_idx";
  DROP INDEX "payload_locked_documents_rels_analytics_days_id_idx";
  DROP INDEX "payload_locked_documents_rels_analytics_visitors_id_idx";
  DROP INDEX "site_settings_maintenance_mode_idx";
  ALTER TABLE "users" DROP COLUMN "totp_secret";
  ALTER TABLE "users" DROP COLUMN "totp_enabled";
  ALTER TABLE "users" DROP COLUMN "totp_last_counter";
  ALTER TABLE "users" DROP COLUMN "totp_recovery_hashes";
  ALTER TABLE "media_locales" DROP COLUMN "caption";
  ALTER TABLE "albums" DROP COLUMN "deleted_at";
  ALTER TABLE "_albums_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "tracks" DROP COLUMN "deleted_at";
  ALTER TABLE "_tracks_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "videos" DROP COLUMN "deleted_at";
  ALTER TABLE "_videos_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "gallery_albums" DROP COLUMN "deleted_at";
  ALTER TABLE "_gallery_albums_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "gallery_items" DROP COLUMN "deleted_at";
  ALTER TABLE "_gallery_items_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "events" DROP COLUMN "deleted_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "posts" DROP COLUMN "deleted_at";
  ALTER TABLE "_posts_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "post_categories" DROP COLUMN "deleted_at";
  ALTER TABLE "_post_categories_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "news" DROP COLUMN "deleted_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "pages" DROP COLUMN "deleted_at";
  ALTER TABLE "_pages_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "faqs" DROP COLUMN "deleted_at";
  ALTER TABLE "_faqs_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "reels" DROP COLUMN "deleted_at";
  ALTER TABLE "_reels_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "courses" DROP COLUMN "deleted_at";
  ALTER TABLE "_courses_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "product_categories" DROP COLUMN "deleted_at";
  ALTER TABLE "_product_categories_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "products" DROP COLUMN "deleted_at";
  ALTER TABLE "_products_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "ad_requests" DROP COLUMN "locale";
  ALTER TABLE "ad_requests" DROP COLUMN "delivery_receipts";
  ALTER TABLE "forum_categories" DROP COLUMN "deleted_at";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "contests" DROP COLUMN "deleted_at";
  ALTER TABLE "_contests_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "announcements" DROP COLUMN "deleted_at";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "backup_reports_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "analytics_days_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "analytics_visitors_id";
  ALTER TABLE "site_settings" DROP COLUMN "maintenance_mode";
  ALTER TABLE "site_settings_locales" DROP COLUMN "maintenance_message";
  ALTER TABLE "site_settings_locales" DROP COLUMN "audience_description";
  DROP TYPE "public"."enum_backup_reports_status";
  DROP TYPE "public"."enum_analytics_days_locale";
  DROP TYPE "public"."enum_ad_requests_locale";
  DROP TYPE "public"."enum_site_settings_ad_formats_currency";`);
}
