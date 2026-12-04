import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_notification_deliveries_locale" AS ENUM('ru', 'uk');
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'threadActivity';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'video';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'post';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'eventReminder';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'merchReminder';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'renewal';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'dunning';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'upload';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'contest';
  ALTER TYPE "public"."enum_notification_prefs_type" ADD VALUE IF NOT EXISTS 'digest';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'threadActivity';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'video';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'post';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'eventReminder';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'merchReminder';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'renewal';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'dunning';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'upload';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'contest';
  ALTER TYPE "public"."enum_notifications_type" ADD VALUE IF NOT EXISTS 'digest';
  ALTER TYPE "public"."enum_announcements_audience" ADD VALUE IF NOT EXISTS 'thread';
  ALTER TYPE "public"."enum_announcements_audience" ADD VALUE IF NOT EXISTS 'city';
  ALTER TYPE "public"."enum__announcements_v_version_audience" ADD VALUE IF NOT EXISTS 'thread';
  ALTER TYPE "public"."enum__announcements_v_version_audience" ADD VALUE IF NOT EXISTS 'city';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'notification-deliver' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'notification-recover' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'notification-publication' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'notification-schedule' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'notification-deliver' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'notification-recover' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'notification-publication' BEFORE 'expireSubscriptions';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'notification-schedule' BEFORE 'expireSubscriptions';
  ALTER TABLE "notification_prefs" ADD COLUMN "timezone" varchar;
  ALTER TABLE "notifications" ADD COLUMN "in_app_visible" boolean DEFAULT true;
  ALTER TABLE "notification_deliveries" ADD COLUMN "user_id" integer;
  ALTER TABLE "notification_deliveries" ADD COLUMN "locale" "enum_notification_deliveries_locale";
  ALTER TABLE "notification_deliveries" ADD COLUMN "attempts" numeric DEFAULT 0;
  ALTER TABLE "notification_deliveries" ADD COLUMN "next_attempt_at" timestamp(3) with time zone;
  ALTER TABLE "notification_deliveries" ADD COLUMN "sent_at" timestamp(3) with time zone;
  ALTER TABLE "notification_deliveries" ADD COLUMN "non_transactional" boolean DEFAULT false;
  ALTER TABLE "notification_deliveries" ADD COLUMN "local_day" varchar;
  ALTER TABLE "telegram_links" ADD COLUMN "enabled" boolean DEFAULT false NOT NULL;
  ALTER TABLE "announcements" ADD COLUMN "city" varchar;
  ALTER TABLE "announcements" ADD COLUMN "thread_id" integer;
  ALTER TABLE "announcements" ADD COLUMN "last_recipient_id" numeric DEFAULT 0;
  ALTER TABLE "announcements" ADD COLUMN "delivery_completed_at" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_city" varchar;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_thread_id" integer;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_last_recipient_id" numeric DEFAULT 0;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_delivery_completed_at" timestamp(3) with time zone;
  ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "announcements" ADD CONSTRAINT "announcements_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_announcements_v" ADD CONSTRAINT "_announcements_v_version_thread_id_threads_id_fk" FOREIGN KEY ("version_thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "notification_prefs_timezone_idx" ON "notification_prefs" USING btree ("timezone");
  CREATE INDEX "notifications_in_app_visible_idx" ON "notifications" USING btree ("in_app_visible");
  CREATE INDEX "notification_deliveries_user_idx" ON "notification_deliveries" USING btree ("user_id");
  CREATE INDEX "notification_deliveries_locale_idx" ON "notification_deliveries" USING btree ("locale");
  CREATE INDEX "notification_deliveries_attempts_idx" ON "notification_deliveries" USING btree ("attempts");
  CREATE INDEX "notification_deliveries_next_attempt_at_idx" ON "notification_deliveries" USING btree ("next_attempt_at");
  CREATE INDEX "notification_deliveries_sent_at_idx" ON "notification_deliveries" USING btree ("sent_at");
  CREATE INDEX "notification_deliveries_non_transactional_idx" ON "notification_deliveries" USING btree ("non_transactional");
  CREATE INDEX "notification_deliveries_local_day_idx" ON "notification_deliveries" USING btree ("local_day");
  CREATE UNIQUE INDEX "notification_channel_idx" ON "notification_deliveries" USING btree ("notification_id","channel");
  CREATE INDEX "user_localDay_nonTransactional_status_idx" ON "notification_deliveries" USING btree ("user_id","local_day","non_transactional","status");
  CREATE INDEX "telegram_links_enabled_idx" ON "telegram_links" USING btree ("enabled");
  CREATE INDEX "announcements_city_idx" ON "announcements" USING btree ("city");
  CREATE INDEX "announcements_thread_idx" ON "announcements" USING btree ("thread_id");
  CREATE INDEX "announcements_last_recipient_id_idx" ON "announcements" USING btree ("last_recipient_id");
  CREATE INDEX "announcements_delivery_completed_at_idx" ON "announcements" USING btree ("delivery_completed_at");
  CREATE INDEX "_announcements_v_version_version_city_idx" ON "_announcements_v" USING btree ("version_city");
  CREATE INDEX "_announcements_v_version_version_thread_idx" ON "_announcements_v" USING btree ("version_thread_id");
  CREATE INDEX "_announcements_v_version_version_last_recipient_id_idx" ON "_announcements_v" USING btree ("version_last_recipient_id");
  CREATE INDEX "_announcements_v_version_version_delivery_completed_at_idx" ON "_announcements_v" USING btree ("version_delivery_completed_at");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notification_deliveries" DROP CONSTRAINT "notification_deliveries_user_id_users_id_fk";
  
  ALTER TABLE "announcements" DROP CONSTRAINT "announcements_thread_id_threads_id_fk";
  
  ALTER TABLE "_announcements_v" DROP CONSTRAINT "_announcements_v_version_thread_id_threads_id_fk";
  
  -- Keep additive enum values so a rollback never deletes notification preferences, content or job history.
  DROP INDEX "notification_prefs_timezone_idx";
  DROP INDEX "notifications_in_app_visible_idx";
  DROP INDEX "notification_deliveries_user_idx";
  DROP INDEX "notification_deliveries_locale_idx";
  DROP INDEX "notification_deliveries_attempts_idx";
  DROP INDEX "notification_deliveries_next_attempt_at_idx";
  DROP INDEX "notification_deliveries_sent_at_idx";
  DROP INDEX "notification_deliveries_non_transactional_idx";
  DROP INDEX "notification_deliveries_local_day_idx";
  DROP INDEX "notification_channel_idx";
  DROP INDEX "user_localDay_nonTransactional_status_idx";
  DROP INDEX "telegram_links_enabled_idx";
  DROP INDEX "announcements_city_idx";
  DROP INDEX "announcements_thread_idx";
  DROP INDEX "announcements_last_recipient_id_idx";
  DROP INDEX "announcements_delivery_completed_at_idx";
  DROP INDEX "_announcements_v_version_version_city_idx";
  DROP INDEX "_announcements_v_version_version_thread_idx";
  DROP INDEX "_announcements_v_version_version_last_recipient_id_idx";
  DROP INDEX "_announcements_v_version_version_delivery_completed_at_idx";
  ALTER TABLE "notification_prefs" DROP COLUMN "timezone";
  ALTER TABLE "notifications" DROP COLUMN "in_app_visible";
  ALTER TABLE "notification_deliveries" DROP COLUMN "user_id";
  ALTER TABLE "notification_deliveries" DROP COLUMN "locale";
  ALTER TABLE "notification_deliveries" DROP COLUMN "attempts";
  ALTER TABLE "notification_deliveries" DROP COLUMN "next_attempt_at";
  ALTER TABLE "notification_deliveries" DROP COLUMN "sent_at";
  ALTER TABLE "notification_deliveries" DROP COLUMN "non_transactional";
  ALTER TABLE "notification_deliveries" DROP COLUMN "local_day";
  ALTER TABLE "telegram_links" DROP COLUMN "enabled";
  ALTER TABLE "announcements" DROP COLUMN "city";
  ALTER TABLE "announcements" DROP COLUMN "thread_id";
  ALTER TABLE "announcements" DROP COLUMN "last_recipient_id";
  ALTER TABLE "announcements" DROP COLUMN "delivery_completed_at";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_city";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_thread_id";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_last_recipient_id";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_delivery_completed_at";
  DROP TYPE "public"."enum_notification_deliveries_locale";`);
}
