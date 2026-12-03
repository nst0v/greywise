import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_interests" AS ENUM('music', 'concerts', 'merch', 'blog', 'courses', 'fanArt', 'discussions');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'expireSubscriptions' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'account-anonymize' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'account-export' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'account-export-cleanup' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'expireSubscriptions' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'account-anonymize' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'account-export' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'account-export-cleanup' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_site_settings_feature_overrides_feature" ADD VALUE 'authVk';
  CREATE TABLE "users_interests" (
    "order" integer NOT NULL,
    "parent_id" integer NOT NULL,
    "value" "enum_users_interests",
    "id" serial PRIMARY KEY NOT NULL
  );

  CREATE TABLE "users_rels" (
    "id" serial PRIMARY KEY NOT NULL,
    "order" integer,
    "parent_id" integer NOT NULL,
    "path" varchar NOT NULL,
    "user_badges_id" integer
  );

  CREATE TABLE "auth_audit_logs" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer,
    "action" varchar NOT NULL,
    "details" jsonb,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "payload_jobs_stats" (
    "id" serial PRIMARY KEY NOT NULL,
    "stats" jsonb,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  ALTER TABLE "users" ADD COLUMN "vk_id" varchar;
  ALTER TABLE "users" ADD COLUMN "email_login_enabled" boolean DEFAULT true;
  ALTER TABLE "users" ADD COLUMN "session_version" numeric DEFAULT 0;
  ALTER TABLE "users" ADD COLUMN "age_confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "age_confirmed_minimum" numeric;
  ALTER TABLE "users" ADD COLUMN "onboarding_completed_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "anonymized_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "_verified" boolean;
  ALTER TABLE "users" ADD COLUMN "_verificationtoken" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar512_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_avatar128_filename" varchar;
  ALTER TABLE "pages" ADD COLUMN "document_version" varchar;
  ALTER TABLE "pages" ADD COLUMN "lawyer_review_required" boolean DEFAULT true;
  ALTER TABLE "_pages_v" ADD COLUMN "version_document_version" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_lawyer_review_required" boolean DEFAULT true;
  ALTER TABLE "payload_jobs" ADD COLUMN "meta" jsonb;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "auth_audit_logs_id" integer;
  ALTER TABLE "users_interests" ADD CONSTRAINT "users_interests_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_user_badges_fk" FOREIGN KEY ("user_badges_id") REFERENCES "public"."user_badges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "auth_audit_logs" ADD CONSTRAINT "auth_audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "users_interests_order_idx" ON "users_interests" USING btree ("order");
  CREATE INDEX "users_interests_parent_idx" ON "users_interests" USING btree ("parent_id");
  CREATE INDEX "users_interests_value_idx" ON "users_interests" USING btree ("value");
  CREATE INDEX "users_rels_order_idx" ON "users_rels" USING btree ("order");
  CREATE INDEX "users_rels_parent_idx" ON "users_rels" USING btree ("parent_id");
  CREATE INDEX "users_rels_path_idx" ON "users_rels" USING btree ("path");
  CREATE INDEX "users_rels_user_badges_id_idx" ON "users_rels" USING btree ("user_badges_id");
  CREATE INDEX "auth_audit_logs_user_idx" ON "auth_audit_logs" USING btree ("user_id");
  CREATE INDEX "auth_audit_logs_action_idx" ON "auth_audit_logs" USING btree ("action");
  CREATE INDEX "auth_audit_logs_updated_at_idx" ON "auth_audit_logs" USING btree ("updated_at");
  CREATE INDEX "auth_audit_logs_created_at_idx" ON "auth_audit_logs" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_auth_audit_logs_fk" FOREIGN KEY ("auth_audit_logs_id") REFERENCES "public"."auth_audit_logs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "users_vk_id_idx" ON "users" USING btree ("vk_id");
  CREATE INDEX "users_email_login_enabled_idx" ON "users" USING btree ("email_login_enabled");
  CREATE INDEX "users_session_version_idx" ON "users" USING btree ("session_version");
  CREATE INDEX "users_age_confirmed_at_idx" ON "users" USING btree ("age_confirmed_at");
  CREATE INDEX "users_age_confirmed_minimum_idx" ON "users" USING btree ("age_confirmed_minimum");
  CREATE INDEX "users_onboarding_completed_at_idx" ON "users" USING btree ("onboarding_completed_at");
  CREATE INDEX "users_anonymized_at_idx" ON "users" USING btree ("anonymized_at");
  CREATE INDEX "users__verified_idx" ON "users" USING btree ("_verified");
  CREATE INDEX "media_sizes_avatar512_sizes_avatar512_filename_idx" ON "media" USING btree ("sizes_avatar512_filename");
  CREATE INDEX "media_sizes_avatar128_sizes_avatar128_filename_idx" ON "media" USING btree ("sizes_avatar128_filename");
  CREATE INDEX "pages_document_version_idx" ON "pages" USING btree ("document_version");
  CREATE INDEX "pages_lawyer_review_required_idx" ON "pages" USING btree ("lawyer_review_required");
  CREATE INDEX "_pages_v_version_version_document_version_idx" ON "_pages_v" USING btree ("version_document_version");
  CREATE INDEX "_pages_v_version_version_lawyer_review_required_idx" ON "_pages_v" USING btree ("version_lawyer_review_required");
  CREATE INDEX "payload_locked_documents_rels_auth_audit_logs_id_idx" ON "payload_locked_documents_rels" USING btree ("auth_audit_logs_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users_interests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "users_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "auth_audit_logs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs_stats" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "users_interests" CASCADE;
  DROP TABLE "users_rels" CASCADE;
  DROP TABLE "auth_audit_logs" CASCADE;
  DROP TABLE "payload_jobs_stats" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_auth_audit_logs_fk";

  DELETE FROM "payload_jobs" WHERE "task_slug"::text IN ('expireSubscriptions', 'account-anonymize', 'account-export', 'account-export-cleanup');
  DELETE FROM "payload_jobs_log" WHERE "task_slug"::text IN ('expireSubscriptions', 'account-anonymize', 'account-export', 'account-export-cleanup');
  DELETE FROM "site_settings_feature_overrides" WHERE "feature"::text = 'authVk';
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  ALTER TABLE "site_settings_feature_overrides" ALTER COLUMN "feature" SET DATA TYPE text;
  DROP TYPE "public"."enum_site_settings_feature_overrides_feature";
  CREATE TYPE "public"."enum_site_settings_feature_overrides_feature" AS ENUM('music', 'watch', 'fans', 'events', 'account', 'shop', 'forum', 'fanUploads', 'vip', 'adsPage', 'contests', 'courses', 'blog', 'giftSubscriptions', 'realtime', 'demoTour');
  ALTER TABLE "site_settings_feature_overrides" ALTER COLUMN "feature" SET DATA TYPE "public"."enum_site_settings_feature_overrides_feature" USING "feature"::"public"."enum_site_settings_feature_overrides_feature";
  DROP INDEX "users_vk_id_idx";
  DROP INDEX "users_email_login_enabled_idx";
  DROP INDEX "users_session_version_idx";
  DROP INDEX "users_age_confirmed_at_idx";
  DROP INDEX "users_age_confirmed_minimum_idx";
  DROP INDEX "users_onboarding_completed_at_idx";
  DROP INDEX "users_anonymized_at_idx";
  DROP INDEX "users__verified_idx";
  DROP INDEX "media_sizes_avatar512_sizes_avatar512_filename_idx";
  DROP INDEX "media_sizes_avatar128_sizes_avatar128_filename_idx";
  DROP INDEX "pages_document_version_idx";
  DROP INDEX "pages_lawyer_review_required_idx";
  DROP INDEX "_pages_v_version_version_document_version_idx";
  DROP INDEX "_pages_v_version_version_lawyer_review_required_idx";
  DROP INDEX "payload_locked_documents_rels_auth_audit_logs_id_idx";
  ALTER TABLE "users" DROP COLUMN "vk_id";
  ALTER TABLE "users" DROP COLUMN "email_login_enabled";
  ALTER TABLE "users" DROP COLUMN "session_version";
  ALTER TABLE "users" DROP COLUMN "age_confirmed_at";
  ALTER TABLE "users" DROP COLUMN "age_confirmed_minimum";
  ALTER TABLE "users" DROP COLUMN "onboarding_completed_at";
  ALTER TABLE "users" DROP COLUMN "anonymized_at";
  ALTER TABLE "users" DROP COLUMN "_verified";
  ALTER TABLE "users" DROP COLUMN "_verificationtoken";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_url";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_width";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_height";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar512_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_url";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_width";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_height";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_avatar128_filename";
  ALTER TABLE "pages" DROP COLUMN "document_version";
  ALTER TABLE "pages" DROP COLUMN "lawyer_review_required";
  ALTER TABLE "_pages_v" DROP COLUMN "version_document_version";
  ALTER TABLE "_pages_v" DROP COLUMN "version_lawyer_review_required";
  ALTER TABLE "payload_jobs" DROP COLUMN "meta";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "auth_audit_logs_id";
  DROP TYPE "public"."enum_users_interests";`);
}
