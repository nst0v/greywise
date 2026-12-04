import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'safety-appeal-link' BEFORE 'forum-hot-scores';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'safety-appeal-link' BEFORE 'forum-hot-scores';`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'privacy-retention', 'moderation-heavy', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'privacy-retention', 'moderation-heavy', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";`);
}
