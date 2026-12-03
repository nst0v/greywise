import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'expireSubscriptions' BEFORE 'payment-webhook';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'payment-refund' BEFORE 'payment-message';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'expireSubscriptions' BEFORE 'payment-webhook';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'payment-refund' BEFORE 'payment-message';
  ALTER TABLE "users" ALTER COLUMN "currency" SET DEFAULT 'EUR';`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  ALTER TABLE "users" ALTER COLUMN "currency" DROP DEFAULT;`);
}
