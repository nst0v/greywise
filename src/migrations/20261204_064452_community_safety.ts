import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_threads_status" AS ENUM('visible', 'pending', 'hidden');
  CREATE TYPE "public"."enum_reports_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_copyright_notices_kind" AS ENUM('notice', 'counter');
  CREATE TYPE "public"."enum_copyright_notices_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_copyright_notices_status" AS ENUM('pending', 'reviewing', 'removed', 'dismissed', 'counterPending', 'restored', 'upheld');
  CREATE TYPE "public"."enum_appeals_locale" AS ENUM('ru', 'uk');
  ALTER TYPE "public"."enum_threads_linked_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_reactions_target_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_favorites_target_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_xp_events_subject_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_reports_target_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_reports_reason" ADD VALUE 'privacy' BEFORE 'other';
  ALTER TYPE "public"."enum_moderation_actions_target_collection" ADD VALUE 'users' BEFORE 'news';
  ALTER TYPE "public"."enum_moderation_actions_action" ADD VALUE 'approve';
  ALTER TYPE "public"."enum_moderation_actions_action" ADD VALUE 'delete';
  ALTER TYPE "public"."enum_moderation_actions_action" ADD VALUE 'revokeTrust';
  ALTER TYPE "public"."enum_word_filters_severity" ADD VALUE 'flag';
  ALTER TYPE "public"."enum_word_filters_severity" ADD VALUE 'hide';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'privacy-retention' BEFORE 'forum-hot-scores';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'moderation-heavy' BEFORE 'forum-hot-scores';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'privacy-retention' BEFORE 'forum-hot-scores';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'moderation-heavy' BEFORE 'forum-hot-scores';
  CREATE TABLE "moderation_templates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "moderation_templates_locales" (
  	"title" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "private_data_views" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"moderator_id" integer NOT NULL,
  	"target_user_id" integer NOT NULL,
  	"purpose" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "copyright_notices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"reference" varchar NOT NULL,
  	"kind" "enum_copyright_notices_kind" NOT NULL,
  	"original_notice_id" integer,
  	"claimant" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"content_url" varchar NOT NULL,
  	"work" varchar NOT NULL,
  	"explanation" varchar NOT NULL,
  	"signature" varchar NOT NULL,
  	"locale" "enum_copyright_notices_locale" NOT NULL,
  	"status" "enum_copyright_notices_status" DEFAULT 'pending' NOT NULL,
  	"decision" varchar,
  	"author_notified_at" timestamp(3) with time zone,
  	"claimant_notified_at" timestamp(3) with time zone,
  	"review_deadline" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "word_filters" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_word_filters_category";
  CREATE TYPE "public"."enum_word_filters_category" AS ENUM('hate', 'slurs', 'threats', 'sexual', 'spam', 'scam', 'drugs', 'doxxing', 'harassment', 'copyright', 'other');
  ALTER TABLE "word_filters" ALTER COLUMN "category" SET DATA TYPE "public"."enum_word_filters_category" USING "category"::"public"."enum_word_filters_category";
  ALTER TABLE "users" ADD COLUMN "trust_revoked_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "privacy_hide_activity" boolean DEFAULT false;
  ALTER TABLE "users_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "threads_id" integer;
  ALTER TABLE "threads" ADD COLUMN "moderation_reasons" jsonb;
  ALTER TABLE "threads" ADD COLUMN "moderation_priority" numeric DEFAULT 3;
  ALTER TABLE "threads" ADD COLUMN "moderation_fingerprint" varchar;
  ALTER TABLE "threads" ADD COLUMN "moderation_approved_at" timestamp(3) with time zone;
  ALTER TABLE "threads" ADD COLUMN "status" "enum_threads_status" DEFAULT 'visible' NOT NULL;
  ALTER TABLE "posts_forum" ADD COLUMN "moderation_reasons" jsonb;
  ALTER TABLE "posts_forum" ADD COLUMN "moderation_priority" numeric DEFAULT 3;
  ALTER TABLE "posts_forum" ADD COLUMN "moderation_fingerprint" varchar;
  ALTER TABLE "posts_forum" ADD COLUMN "moderation_approved_at" timestamp(3) with time zone;
  ALTER TABLE "fan_uploads" ADD COLUMN "moderation_reasons" jsonb;
  ALTER TABLE "fan_uploads" ADD COLUMN "moderation_priority" numeric DEFAULT 3;
  ALTER TABLE "fan_uploads" ADD COLUMN "moderation_fingerprint" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "moderation_approved_at" timestamp(3) with time zone;
  ALTER TABLE "reports" ADD COLUMN "locale" "enum_reports_locale" DEFAULT 'ru' NOT NULL;
  ALTER TABLE "reports" ADD COLUMN "priority_rank" numeric DEFAULT 2;
  ALTER TABLE "reports" ADD COLUMN "resolution" varchar;
  ALTER TABLE "moderation_actions" ADD COLUMN "previous_state" jsonb;
  ALTER TABLE "moderation_actions" ADD COLUMN "report_id" integer;
  ALTER TABLE "appeals" ADD COLUMN "locale" "enum_appeals_locale" DEFAULT 'ru';
  ALTER TABLE "appeals" ADD COLUMN "resolution" varchar;
  ALTER TABLE "appeals" ADD COLUMN "decided_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "moderation_templates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "private_data_views_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "copyright_notices_id" integer;
  ALTER TABLE "moderation_templates_locales" ADD CONSTRAINT "moderation_templates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."moderation_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "private_data_views" ADD CONSTRAINT "private_data_views_moderator_id_users_id_fk" FOREIGN KEY ("moderator_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "private_data_views" ADD CONSTRAINT "private_data_views_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "copyright_notices" ADD CONSTRAINT "copyright_notices_original_notice_id_copyright_notices_id_fk" FOREIGN KEY ("original_notice_id") REFERENCES "public"."copyright_notices"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "moderation_templates_updated_at_idx" ON "moderation_templates" USING btree ("updated_at");
  CREATE INDEX "moderation_templates_created_at_idx" ON "moderation_templates" USING btree ("created_at");
  CREATE INDEX "moderation_templates_title_idx" ON "moderation_templates_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "moderation_templates_locales_locale_parent_id_unique" ON "moderation_templates_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "moderation_templates_locales_parent_id_idx" ON "moderation_templates_locales" USING btree ("_parent_id");
  CREATE INDEX "private_data_views_moderator_idx" ON "private_data_views" USING btree ("moderator_id");
  CREATE INDEX "private_data_views_target_user_idx" ON "private_data_views" USING btree ("target_user_id");
  CREATE INDEX "private_data_views_purpose_idx" ON "private_data_views" USING btree ("purpose");
  CREATE INDEX "private_data_views_updated_at_idx" ON "private_data_views" USING btree ("updated_at");
  CREATE INDEX "private_data_views_created_at_idx" ON "private_data_views" USING btree ("created_at");
  CREATE UNIQUE INDEX "copyright_notices_reference_idx" ON "copyright_notices" USING btree ("reference");
  CREATE INDEX "copyright_notices_kind_idx" ON "copyright_notices" USING btree ("kind");
  CREATE INDEX "copyright_notices_original_notice_idx" ON "copyright_notices" USING btree ("original_notice_id");
  CREATE INDEX "copyright_notices_claimant_idx" ON "copyright_notices" USING btree ("claimant");
  CREATE INDEX "copyright_notices_email_idx" ON "copyright_notices" USING btree ("email");
  CREATE INDEX "copyright_notices_content_url_idx" ON "copyright_notices" USING btree ("content_url");
  CREATE INDEX "copyright_notices_signature_idx" ON "copyright_notices" USING btree ("signature");
  CREATE INDEX "copyright_notices_locale_idx" ON "copyright_notices" USING btree ("locale");
  CREATE INDEX "copyright_notices_status_idx" ON "copyright_notices" USING btree ("status");
  CREATE INDEX "copyright_notices_author_notified_at_idx" ON "copyright_notices" USING btree ("author_notified_at");
  CREATE INDEX "copyright_notices_claimant_notified_at_idx" ON "copyright_notices" USING btree ("claimant_notified_at");
  CREATE INDEX "copyright_notices_review_deadline_idx" ON "copyright_notices" USING btree ("review_deadline");
  CREATE INDEX "copyright_notices_updated_at_idx" ON "copyright_notices" USING btree ("updated_at");
  CREATE INDEX "copyright_notices_created_at_idx" ON "copyright_notices" USING btree ("created_at");
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_threads_fk" FOREIGN KEY ("threads_id") REFERENCES "public"."threads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_moderation_templates_fk" FOREIGN KEY ("moderation_templates_id") REFERENCES "public"."moderation_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_private_data_views_fk" FOREIGN KEY ("private_data_views_id") REFERENCES "public"."private_data_views"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_copyright_notices_fk" FOREIGN KEY ("copyright_notices_id") REFERENCES "public"."copyright_notices"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_trust_revoked_at_idx" ON "users" USING btree ("trust_revoked_at");
  CREATE INDEX "users_privacy_privacy_hide_activity_idx" ON "users" USING btree ("privacy_hide_activity");
  CREATE INDEX "users_rels_users_id_idx" ON "users_rels" USING btree ("users_id");
  CREATE INDEX "users_rels_threads_id_idx" ON "users_rels" USING btree ("threads_id");
  CREATE INDEX "threads_moderation_priority_idx" ON "threads" USING btree ("moderation_priority");
  CREATE INDEX "threads_moderation_fingerprint_idx" ON "threads" USING btree ("moderation_fingerprint");
  CREATE INDEX "threads_moderation_approved_at_idx" ON "threads" USING btree ("moderation_approved_at");
  CREATE INDEX "threads_status_idx" ON "threads" USING btree ("status");
  CREATE INDEX "posts_forum_moderation_priority_idx" ON "posts_forum" USING btree ("moderation_priority");
  CREATE INDEX "posts_forum_moderation_fingerprint_idx" ON "posts_forum" USING btree ("moderation_fingerprint");
  CREATE INDEX "posts_forum_moderation_approved_at_idx" ON "posts_forum" USING btree ("moderation_approved_at");
  CREATE INDEX "fan_uploads_moderation_priority_idx" ON "fan_uploads" USING btree ("moderation_priority");
  CREATE INDEX "fan_uploads_moderation_fingerprint_idx" ON "fan_uploads" USING btree ("moderation_fingerprint");
  CREATE INDEX "fan_uploads_moderation_approved_at_idx" ON "fan_uploads" USING btree ("moderation_approved_at");
  CREATE INDEX "reports_locale_idx" ON "reports" USING btree ("locale");
  CREATE INDEX "reports_priority_rank_idx" ON "reports" USING btree ("priority_rank");
  CREATE INDEX "status_priorityRank_createdAt_idx" ON "reports" USING btree ("status","priority_rank","created_at");
  CREATE INDEX "moderation_actions_report_idx" ON "moderation_actions" USING btree ("report_id");
  CREATE INDEX "appeals_locale_idx" ON "appeals" USING btree ("locale");
  CREATE INDEX "appeals_decided_at_idx" ON "appeals" USING btree ("decided_at");
  CREATE INDEX "payload_locked_documents_rels_moderation_templates_id_idx" ON "payload_locked_documents_rels" USING btree ("moderation_templates_id");
  CREATE INDEX "payload_locked_documents_rels_private_data_views_id_idx" ON "payload_locked_documents_rels" USING btree ("private_data_views_id");
  CREATE INDEX "payload_locked_documents_rels_copyright_notices_id_idx" ON "payload_locked_documents_rels" USING btree ("copyright_notices_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "moderation_templates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "moderation_templates_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "private_data_views" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "copyright_notices" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "moderation_templates" CASCADE;
  DROP TABLE "moderation_templates_locales" CASCADE;
  DROP TABLE "private_data_views" CASCADE;
  DROP TABLE "copyright_notices" CASCADE;
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_users_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_threads_fk";
  
  ALTER TABLE "moderation_actions" DROP CONSTRAINT "moderation_actions_report_id_reports_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_moderation_templates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_private_data_views_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_copyright_notices_fk";
  
  ALTER TABLE "threads" ALTER COLUMN "linked_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_threads_linked_collection";
  CREATE TYPE "public"."enum_threads_linked_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "threads" ALTER COLUMN "linked_collection" SET DATA TYPE "public"."enum_threads_linked_collection" USING "linked_collection"::"public"."enum_threads_linked_collection";
  ALTER TABLE "reactions" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_reactions_target_collection";
  CREATE TYPE "public"."enum_reactions_target_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "reactions" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_reactions_target_collection" USING "target_collection"::"public"."enum_reactions_target_collection";
  ALTER TABLE "favorites" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_favorites_target_collection";
  CREATE TYPE "public"."enum_favorites_target_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "favorites" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_favorites_target_collection" USING "target_collection"::"public"."enum_favorites_target_collection";
  ALTER TABLE "xp_events" ALTER COLUMN "subject_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_xp_events_subject_collection";
  CREATE TYPE "public"."enum_xp_events_subject_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "xp_events" ALTER COLUMN "subject_collection" SET DATA TYPE "public"."enum_xp_events_subject_collection" USING "subject_collection"::"public"."enum_xp_events_subject_collection";
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_reports_target_collection";
  CREATE TYPE "public"."enum_reports_target_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_reports_target_collection" USING "target_collection"::"public"."enum_reports_target_collection";
  ALTER TABLE "reports" ALTER COLUMN "reason" SET DATA TYPE text;
  DROP TYPE "public"."enum_reports_reason";
  CREATE TYPE "public"."enum_reports_reason" AS ENUM('spam', 'harassment', 'hate', 'sexual', 'copyright', 'other');
  ALTER TABLE "reports" ALTER COLUMN "reason" SET DATA TYPE "public"."enum_reports_reason" USING "reason"::"public"."enum_reports_reason";
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_moderation_actions_target_collection";
  CREATE TYPE "public"."enum_moderation_actions_target_collection" AS ENUM('news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_moderation_actions_target_collection" USING "target_collection"::"public"."enum_moderation_actions_target_collection";
  ALTER TABLE "moderation_actions" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_moderation_actions_action";
  CREATE TYPE "public"."enum_moderation_actions_action" AS ENUM('warn', 'mute', 'ban', 'shadowBan', 'hide', 'restore', 'unban');
  ALTER TABLE "moderation_actions" ALTER COLUMN "action" SET DATA TYPE "public"."enum_moderation_actions_action" USING "action"::"public"."enum_moderation_actions_action";
  ALTER TABLE "word_filters" ALTER COLUMN "severity" SET DATA TYPE text;
  ALTER TABLE "word_filters" ALTER COLUMN "severity" SET DEFAULT 'review'::text;
  DROP TYPE "public"."enum_word_filters_severity";
  CREATE TYPE "public"."enum_word_filters_severity" AS ENUM('review', 'block');
  ALTER TABLE "word_filters" ALTER COLUMN "severity" SET DEFAULT 'review'::"public"."enum_word_filters_severity";
  ALTER TABLE "word_filters" ALTER COLUMN "severity" SET DATA TYPE "public"."enum_word_filters_severity" USING "severity"::"public"."enum_word_filters_severity";
  ALTER TABLE "word_filters" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_word_filters_category";
  CREATE TYPE "public"."enum_word_filters_category" AS ENUM('spam', 'harassment', 'hate', 'sexual', 'copyright', 'other');
  ALTER TABLE "word_filters" ALTER COLUMN "category" SET DATA TYPE "public"."enum_word_filters_category" USING "category"::"public"."enum_word_filters_category";
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "users_trust_revoked_at_idx";
  DROP INDEX "users_privacy_privacy_hide_activity_idx";
  DROP INDEX "users_rels_users_id_idx";
  DROP INDEX "users_rels_threads_id_idx";
  DROP INDEX "threads_moderation_priority_idx";
  DROP INDEX "threads_moderation_fingerprint_idx";
  DROP INDEX "threads_moderation_approved_at_idx";
  DROP INDEX "threads_status_idx";
  DROP INDEX "posts_forum_moderation_priority_idx";
  DROP INDEX "posts_forum_moderation_fingerprint_idx";
  DROP INDEX "posts_forum_moderation_approved_at_idx";
  DROP INDEX "fan_uploads_moderation_priority_idx";
  DROP INDEX "fan_uploads_moderation_fingerprint_idx";
  DROP INDEX "fan_uploads_moderation_approved_at_idx";
  DROP INDEX "reports_locale_idx";
  DROP INDEX "reports_priority_rank_idx";
  DROP INDEX "status_priorityRank_createdAt_idx";
  DROP INDEX "moderation_actions_report_idx";
  DROP INDEX "appeals_locale_idx";
  DROP INDEX "appeals_decided_at_idx";
  DROP INDEX "payload_locked_documents_rels_moderation_templates_id_idx";
  DROP INDEX "payload_locked_documents_rels_private_data_views_id_idx";
  DROP INDEX "payload_locked_documents_rels_copyright_notices_id_idx";
  ALTER TABLE "users" DROP COLUMN "trust_revoked_at";
  ALTER TABLE "users" DROP COLUMN "privacy_hide_activity";
  ALTER TABLE "users_rels" DROP COLUMN "users_id";
  ALTER TABLE "users_rels" DROP COLUMN "threads_id";
  ALTER TABLE "threads" DROP COLUMN "moderation_reasons";
  ALTER TABLE "threads" DROP COLUMN "moderation_priority";
  ALTER TABLE "threads" DROP COLUMN "moderation_fingerprint";
  ALTER TABLE "threads" DROP COLUMN "moderation_approved_at";
  ALTER TABLE "threads" DROP COLUMN "status";
  ALTER TABLE "posts_forum" DROP COLUMN "moderation_reasons";
  ALTER TABLE "posts_forum" DROP COLUMN "moderation_priority";
  ALTER TABLE "posts_forum" DROP COLUMN "moderation_fingerprint";
  ALTER TABLE "posts_forum" DROP COLUMN "moderation_approved_at";
  ALTER TABLE "fan_uploads" DROP COLUMN "moderation_reasons";
  ALTER TABLE "fan_uploads" DROP COLUMN "moderation_priority";
  ALTER TABLE "fan_uploads" DROP COLUMN "moderation_fingerprint";
  ALTER TABLE "fan_uploads" DROP COLUMN "moderation_approved_at";
  ALTER TABLE "reports" DROP COLUMN "locale";
  ALTER TABLE "reports" DROP COLUMN "priority_rank";
  ALTER TABLE "reports" DROP COLUMN "resolution";
  ALTER TABLE "moderation_actions" DROP COLUMN "previous_state";
  ALTER TABLE "moderation_actions" DROP COLUMN "report_id";
  ALTER TABLE "appeals" DROP COLUMN "locale";
  ALTER TABLE "appeals" DROP COLUMN "resolution";
  ALTER TABLE "appeals" DROP COLUMN "decided_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "moderation_templates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "private_data_views_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "copyright_notices_id";
  DROP TYPE "public"."enum_threads_status";
  DROP TYPE "public"."enum_reports_locale";
  DROP TYPE "public"."enum_copyright_notices_kind";
  DROP TYPE "public"."enum_copyright_notices_locale";
  DROP TYPE "public"."enum_copyright_notices_status";
  DROP TYPE "public"."enum_appeals_locale";`);
}
