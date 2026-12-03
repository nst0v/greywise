import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'post';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'reply';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'reactionReceived';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'uploadApproved';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'contestEntry';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'contestWin';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'dailyVisit';
  ALTER TYPE "public"."enum_xp_events_type" ADD VALUE 'vipPurchase';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'badge-source' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'badge-event' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'badge-listen' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'badge-refresh' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'badge-source' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'badge-event' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'badge-listen' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'badge-refresh' BEFORE 'schedulePublish';
  CREATE TABLE "badge_events" (
    "id" serial PRIMARY KEY NOT NULL,
    "user_id" integer NOT NULL,
    "key" varchar NOT NULL,
    "type" varchar NOT NULL,
    "subject_collection" varchar NOT NULL,
    "subject_id" varchar NOT NULL,
    "occurred_at" timestamp(3) with time zone NOT NULL,
    "revoked_at" timestamp(3) with time zone,
    "data" jsonb,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "users" ADD COLUMN "privacy_leaderboard_opt_out" boolean DEFAULT false;
  ALTER TABLE "course_enrollments" ADD COLUMN "completed_at" timestamp(3) with time zone;
  ALTER TABLE "user_badges" ADD COLUMN "revoked_at" timestamp(3) with time zone;
  ALTER TABLE "user_badges" ADD COLUMN "notified_at" timestamp(3) with time zone;
  ALTER TABLE "user_badges" ADD COLUMN "source_key" varchar;
  ALTER TABLE "xp_events" ADD COLUMN "event_key" varchar;
  ALTER TABLE "xp_events" ADD COLUMN "occurred_at" timestamp(3) with time zone;
  ALTER TABLE "xp_events" ADD COLUMN "revoked_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "badge_events_id" integer;
  ALTER TABLE "badge_events" ADD CONSTRAINT "badge_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "badge_events_user_idx" ON "badge_events" USING btree ("user_id");
  CREATE UNIQUE INDEX "badge_events_key_idx" ON "badge_events" USING btree ("key");
  CREATE INDEX "badge_events_type_idx" ON "badge_events" USING btree ("type");
  CREATE INDEX "badge_events_subject_collection_idx" ON "badge_events" USING btree ("subject_collection");
  CREATE INDEX "badge_events_subject_id_idx" ON "badge_events" USING btree ("subject_id");
  CREATE INDEX "badge_events_occurred_at_idx" ON "badge_events" USING btree ("occurred_at");
  CREATE INDEX "badge_events_revoked_at_idx" ON "badge_events" USING btree ("revoked_at");
  CREATE INDEX "badge_events_updated_at_idx" ON "badge_events" USING btree ("updated_at");
  CREATE INDEX "badge_events_created_at_idx" ON "badge_events" USING btree ("created_at");
  CREATE INDEX "user_type_occurredAt_idx" ON "badge_events" USING btree ("user_id","type","occurred_at");
  CREATE INDEX "subjectCollection_subjectId_idx" ON "badge_events" USING btree ("subject_collection","subject_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_badge_events_fk" FOREIGN KEY ("badge_events_id") REFERENCES "public"."badge_events"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_privacy_privacy_leaderboard_opt_out_idx" ON "users" USING btree ("privacy_leaderboard_opt_out");
  CREATE INDEX "course_enrollments_completed_at_idx" ON "course_enrollments" USING btree ("completed_at");
  CREATE INDEX "user_badges_revoked_at_idx" ON "user_badges" USING btree ("revoked_at");
  CREATE INDEX "user_badges_notified_at_idx" ON "user_badges" USING btree ("notified_at");
  CREATE INDEX "user_badges_source_key_idx" ON "user_badges" USING btree ("source_key");
  CREATE UNIQUE INDEX "xp_events_event_key_idx" ON "xp_events" USING btree ("event_key");
  CREATE INDEX "xp_events_occurred_at_idx" ON "xp_events" USING btree ("occurred_at");
  CREATE INDEX "xp_events_revoked_at_idx" ON "xp_events" USING btree ("revoked_at");
  CREATE INDEX "payload_locked_documents_rels_badge_events_id_idx" ON "payload_locked_documents_rels" USING btree ("badge_events_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "badge_events" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "badge_events" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_badge_events_fk";

  ALTER TABLE "xp_events" ALTER COLUMN "type" SET DATA TYPE text;
  UPDATE xp_events SET type=CASE WHEN type IN ('post','reply') THEN 'forumPost' WHEN type='reactionReceived' THEN 'reaction' WHEN type IN ('uploadApproved','contestEntry','contestWin') THEN 'fanUpload' ELSE 'manual' END WHERE type IN ('post','reply','reactionReceived','uploadApproved','contestEntry','contestWin','dailyVisit','vipPurchase');
  UPDATE payload_jobs_log SET task_slug='inline' WHERE task_slug::text IN ('badge-source','badge-event','badge-listen','badge-refresh');
  DELETE FROM payload_jobs WHERE task_slug::text IN ('badge-source','badge-event','badge-listen','badge-refresh');
  DROP TYPE "public"."enum_xp_events_type";
  CREATE TYPE "public"."enum_xp_events_type" AS ENUM('registration', 'reaction', 'forumPost', 'fanUpload', 'attendance', 'manual');
  ALTER TABLE "xp_events" ALTER COLUMN "type" SET DATA TYPE "public"."enum_xp_events_type" USING "type"::"public"."enum_xp_events_type";
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "users_privacy_privacy_leaderboard_opt_out_idx";
  DROP INDEX "course_enrollments_completed_at_idx";
  DROP INDEX "user_badges_revoked_at_idx";
  DROP INDEX "user_badges_notified_at_idx";
  DROP INDEX "user_badges_source_key_idx";
  DROP INDEX "xp_events_event_key_idx";
  DROP INDEX "xp_events_occurred_at_idx";
  DROP INDEX "xp_events_revoked_at_idx";
  DROP INDEX "payload_locked_documents_rels_badge_events_id_idx";
  ALTER TABLE "users" DROP COLUMN "privacy_leaderboard_opt_out";
  ALTER TABLE "course_enrollments" DROP COLUMN "completed_at";
  ALTER TABLE "user_badges" DROP COLUMN "revoked_at";
  ALTER TABLE "user_badges" DROP COLUMN "notified_at";
  ALTER TABLE "user_badges" DROP COLUMN "source_key";
  ALTER TABLE "xp_events" DROP COLUMN "event_key";
  ALTER TABLE "xp_events" DROP COLUMN "occurred_at";
  ALTER TABLE "xp_events" DROP COLUMN "revoked_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "badge_events_id";`);
}
