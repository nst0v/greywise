import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_fan_uploads_processing_status" AS ENUM('queued', 'processing', 'ready', 'failed');
  CREATE TABLE "upload_sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"owner_id" integer NOT NULL,
  	"key" varchar NOT NULL,
  	"upload_id" varchar NOT NULL,
  	"filename" varchar NOT NULL,
  	"mime_type" varchar NOT NULL,
  	"bytes" numeric NOT NULL,
  	"completed" boolean DEFAULT false,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"fan_upload_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "contests" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "contests" ALTER COLUMN "status" SET DEFAULT 'draft'::text;
  DROP TYPE "public"."contests_business_status";
  CREATE TYPE "public"."contests_business_status" AS ENUM('draft', 'submissions', 'voting', 'closed', 'upcoming', 'active', 'finished', 'canceled');
  ALTER TABLE "contests" ALTER COLUMN "status" SET DEFAULT 'draft'::"public"."contests_business_status";
  ALTER TABLE "contests" ALTER COLUMN "status" SET DATA TYPE "public"."contests_business_status" USING "status"::"public"."contests_business_status";
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DATA TYPE text;
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DEFAULT 'draft'::text;
  DROP TYPE "public"."_contests_v_version_business_status";
  CREATE TYPE "public"."_contests_v_version_business_status" AS ENUM('draft', 'submissions', 'voting', 'closed', 'upcoming', 'active', 'finished', 'canceled');
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DEFAULT 'draft'::"public"."_contests_v_version_business_status";
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DATA TYPE "public"."_contests_v_version_business_status" USING "version_status"::"public"."_contests_v_version_business_status";
  ALTER TABLE "fan_uploads" ADD COLUMN "text_body" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "external_url" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "rights_confirmed" boolean DEFAULT false;
  ALTER TABLE "fan_uploads" ADD COLUMN "is_adult" boolean DEFAULT false;
  ALTER TABLE "fan_uploads" ADD COLUMN "city_opt_in" boolean DEFAULT false;
  ALTER TABLE "fan_uploads" ADD COLUMN "share_attribution" boolean DEFAULT false;
  ALTER TABLE "fan_uploads" ADD COLUMN "trim_start" numeric;
  ALTER TABLE "fan_uploads" ADD COLUMN "trim_end" numeric;
  ALTER TABLE "fan_uploads" ADD COLUMN "original_key" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "processed_key" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "poster_key" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "variants" jsonb;
  ALTER TABLE "fan_uploads" ADD COLUMN "blurhash" varchar;
  ALTER TABLE "fan_uploads" ADD COLUMN "processing_status" "enum_fan_uploads_processing_status";
  ALTER TABLE "fan_uploads" ADD COLUMN "processing_reason" varchar;
  ALTER TABLE "contests" ADD COLUMN "voting_starts_at" timestamp(3) with time zone;
  ALTER TABLE "contests" ADD COLUMN "hide_vote_counts" boolean DEFAULT true;
  ALTER TABLE "contests" ADD COLUMN "winner_badge_id" integer;
  ALTER TABLE "contests_locales" ADD COLUMN "artist_comment" varchar;
  ALTER TABLE "_contests_v" ADD COLUMN "version_voting_starts_at" timestamp(3) with time zone;
  ALTER TABLE "_contests_v" ADD COLUMN "version_hide_vote_counts" boolean DEFAULT true;
  ALTER TABLE "_contests_v" ADD COLUMN "version_winner_badge_id" integer;
  ALTER TABLE "_contests_v_locales" ADD COLUMN "version_artist_comment" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "upload_sessions_id" integer;
  ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_fan_upload_id_fan_uploads_id_fk" FOREIGN KEY ("fan_upload_id") REFERENCES "public"."fan_uploads"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "upload_sessions_owner_idx" ON "upload_sessions" USING btree ("owner_id");
  CREATE UNIQUE INDEX "upload_sessions_key_idx" ON "upload_sessions" USING btree ("key");
  CREATE INDEX "upload_sessions_upload_id_idx" ON "upload_sessions" USING btree ("upload_id");
  CREATE INDEX "upload_sessions_filename_idx" ON "upload_sessions" USING btree ("filename");
  CREATE INDEX "upload_sessions_mime_type_idx" ON "upload_sessions" USING btree ("mime_type");
  CREATE INDEX "upload_sessions_bytes_idx" ON "upload_sessions" USING btree ("bytes");
  CREATE INDEX "upload_sessions_completed_idx" ON "upload_sessions" USING btree ("completed");
  CREATE INDEX "upload_sessions_expires_at_idx" ON "upload_sessions" USING btree ("expires_at");
  CREATE INDEX "upload_sessions_fan_upload_idx" ON "upload_sessions" USING btree ("fan_upload_id");
  CREATE INDEX "upload_sessions_updated_at_idx" ON "upload_sessions" USING btree ("updated_at");
  CREATE INDEX "upload_sessions_created_at_idx" ON "upload_sessions" USING btree ("created_at");
  ALTER TABLE "contests" ADD CONSTRAINT "contests_winner_badge_id_badges_id_fk" FOREIGN KEY ("winner_badge_id") REFERENCES "public"."badges"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_contests_v" ADD CONSTRAINT "_contests_v_version_winner_badge_id_badges_id_fk" FOREIGN KEY ("version_winner_badge_id") REFERENCES "public"."badges"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_upload_sessions_fk" FOREIGN KEY ("upload_sessions_id") REFERENCES "public"."upload_sessions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "fan_uploads_external_url_idx" ON "fan_uploads" USING btree ("external_url");
  CREATE INDEX "fan_uploads_rights_confirmed_idx" ON "fan_uploads" USING btree ("rights_confirmed");
  CREATE INDEX "fan_uploads_is_adult_idx" ON "fan_uploads" USING btree ("is_adult");
  CREATE INDEX "fan_uploads_city_opt_in_idx" ON "fan_uploads" USING btree ("city_opt_in");
  CREATE INDEX "fan_uploads_share_attribution_idx" ON "fan_uploads" USING btree ("share_attribution");
  CREATE INDEX "fan_uploads_trim_start_idx" ON "fan_uploads" USING btree ("trim_start");
  CREATE INDEX "fan_uploads_trim_end_idx" ON "fan_uploads" USING btree ("trim_end");
  CREATE INDEX "fan_uploads_original_key_idx" ON "fan_uploads" USING btree ("original_key");
  CREATE INDEX "fan_uploads_processed_key_idx" ON "fan_uploads" USING btree ("processed_key");
  CREATE INDEX "fan_uploads_poster_key_idx" ON "fan_uploads" USING btree ("poster_key");
  CREATE INDEX "fan_uploads_blurhash_idx" ON "fan_uploads" USING btree ("blurhash");
  CREATE INDEX "fan_uploads_processing_status_idx" ON "fan_uploads" USING btree ("processing_status");
  CREATE INDEX "fan_uploads_processing_reason_idx" ON "fan_uploads" USING btree ("processing_reason");
  CREATE INDEX "contests_voting_starts_at_idx" ON "contests" USING btree ("voting_starts_at");
  CREATE INDEX "contests_hide_vote_counts_idx" ON "contests" USING btree ("hide_vote_counts");
  CREATE INDEX "contests_winner_badge_idx" ON "contests" USING btree ("winner_badge_id");
  CREATE INDEX "_contests_v_version_version_voting_starts_at_idx" ON "_contests_v" USING btree ("version_voting_starts_at");
  CREATE INDEX "_contests_v_version_version_hide_vote_counts_idx" ON "_contests_v" USING btree ("version_hide_vote_counts");
  CREATE INDEX "_contests_v_version_version_winner_badge_idx" ON "_contests_v" USING btree ("version_winner_badge_id");
  CREATE INDEX "payload_locked_documents_rels_upload_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("upload_sessions_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "upload_sessions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "upload_sessions" CASCADE;
  ALTER TABLE "contests" DROP CONSTRAINT "contests_winner_badge_id_badges_id_fk";
  
  ALTER TABLE "_contests_v" DROP CONSTRAINT "_contests_v_version_winner_badge_id_badges_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_upload_sessions_fk";
  
  ALTER TABLE "contests" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "contests" ALTER COLUMN "status" SET DEFAULT 'upcoming'::text;
  UPDATE "contests" SET "status"=CASE "status" WHEN 'draft' THEN 'upcoming' WHEN 'submissions' THEN 'active' WHEN 'closed' THEN 'finished' ELSE "status" END;
  DROP TYPE "public"."contests_business_status";
  CREATE TYPE "public"."contests_business_status" AS ENUM('upcoming', 'active', 'voting', 'finished', 'canceled');
  ALTER TABLE "contests" ALTER COLUMN "status" SET DEFAULT 'upcoming'::"public"."contests_business_status";
  ALTER TABLE "contests" ALTER COLUMN "status" SET DATA TYPE "public"."contests_business_status" USING "status"::"public"."contests_business_status";
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DATA TYPE text;
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DEFAULT 'upcoming'::text;
  UPDATE "_contests_v" SET "version_status"=CASE "version_status" WHEN 'draft' THEN 'upcoming' WHEN 'submissions' THEN 'active' WHEN 'closed' THEN 'finished' ELSE "version_status" END;
  DROP TYPE "public"."_contests_v_version_business_status";
  CREATE TYPE "public"."_contests_v_version_business_status" AS ENUM('upcoming', 'active', 'voting', 'finished', 'canceled');
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DEFAULT 'upcoming'::"public"."_contests_v_version_business_status";
  ALTER TABLE "_contests_v" ALTER COLUMN "version_status" SET DATA TYPE "public"."_contests_v_version_business_status" USING "version_status"::"public"."_contests_v_version_business_status";
  DROP INDEX "fan_uploads_external_url_idx";
  DROP INDEX "fan_uploads_rights_confirmed_idx";
  DROP INDEX "fan_uploads_is_adult_idx";
  DROP INDEX "fan_uploads_city_opt_in_idx";
  DROP INDEX "fan_uploads_share_attribution_idx";
  DROP INDEX "fan_uploads_trim_start_idx";
  DROP INDEX "fan_uploads_trim_end_idx";
  DROP INDEX "fan_uploads_original_key_idx";
  DROP INDEX "fan_uploads_processed_key_idx";
  DROP INDEX "fan_uploads_poster_key_idx";
  DROP INDEX "fan_uploads_blurhash_idx";
  DROP INDEX "fan_uploads_processing_status_idx";
  DROP INDEX "fan_uploads_processing_reason_idx";
  DROP INDEX "contests_voting_starts_at_idx";
  DROP INDEX "contests_hide_vote_counts_idx";
  DROP INDEX "contests_winner_badge_idx";
  DROP INDEX "_contests_v_version_version_voting_starts_at_idx";
  DROP INDEX "_contests_v_version_version_hide_vote_counts_idx";
  DROP INDEX "_contests_v_version_version_winner_badge_idx";
  DROP INDEX "payload_locked_documents_rels_upload_sessions_id_idx";
  ALTER TABLE "fan_uploads" DROP COLUMN "text_body";
  ALTER TABLE "fan_uploads" DROP COLUMN "external_url";
  ALTER TABLE "fan_uploads" DROP COLUMN "rights_confirmed";
  ALTER TABLE "fan_uploads" DROP COLUMN "is_adult";
  ALTER TABLE "fan_uploads" DROP COLUMN "city_opt_in";
  ALTER TABLE "fan_uploads" DROP COLUMN "share_attribution";
  ALTER TABLE "fan_uploads" DROP COLUMN "trim_start";
  ALTER TABLE "fan_uploads" DROP COLUMN "trim_end";
  ALTER TABLE "fan_uploads" DROP COLUMN "original_key";
  ALTER TABLE "fan_uploads" DROP COLUMN "processed_key";
  ALTER TABLE "fan_uploads" DROP COLUMN "poster_key";
  ALTER TABLE "fan_uploads" DROP COLUMN "variants";
  ALTER TABLE "fan_uploads" DROP COLUMN "blurhash";
  ALTER TABLE "fan_uploads" DROP COLUMN "processing_status";
  ALTER TABLE "fan_uploads" DROP COLUMN "processing_reason";
  ALTER TABLE "contests" DROP COLUMN "voting_starts_at";
  ALTER TABLE "contests" DROP COLUMN "hide_vote_counts";
  ALTER TABLE "contests" DROP COLUMN "winner_badge_id";
  ALTER TABLE "contests_locales" DROP COLUMN "artist_comment";
  ALTER TABLE "_contests_v" DROP COLUMN "version_voting_starts_at";
  ALTER TABLE "_contests_v" DROP COLUMN "version_hide_vote_counts";
  ALTER TABLE "_contests_v" DROP COLUMN "version_winner_badge_id";
  ALTER TABLE "_contests_v_locales" DROP COLUMN "version_artist_comment";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "upload_sessions_id";
  DROP TYPE "public"."enum_fan_uploads_processing_status";`);
}
