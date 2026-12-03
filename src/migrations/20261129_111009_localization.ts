import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_users_currency" AS ENUM('RUB', 'UAH');
  CREATE TYPE "public"."enum_media_available_locales" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_media_language" AS ENUM('ru', 'uk', 'other');
  CREATE TYPE "public"."enum_pages_available_locales" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TABLE "media_available_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_media_available_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_available_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_pages_available_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_pages_status" DEFAULT 'draft' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pages_locales" (
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"body" jsonb NOT NULL,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "users" ADD COLUMN "locale" "enum_users_locale" DEFAULT 'ru' NOT NULL;
  ALTER TABLE "users" ADD COLUMN "currency" "enum_users_currency";
  ALTER TABLE "media" ADD COLUMN "language" "enum_media_language";
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pages_id" integer;
  ALTER TABLE "media_available_locales" ADD CONSTRAINT "media_available_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_available_locales" ADD CONSTRAINT "pages_available_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "media_available_locales_order_idx" ON "media_available_locales" USING btree ("order");
  CREATE INDEX "media_available_locales_parent_idx" ON "media_available_locales" USING btree ("parent_id");
  CREATE INDEX "media_available_locales_value_idx" ON "media_available_locales" USING btree ("value");
  CREATE INDEX "pages_available_locales_order_idx" ON "pages_available_locales" USING btree ("order");
  CREATE INDEX "pages_available_locales_parent_idx" ON "pages_available_locales" USING btree ("parent_id");
  CREATE INDEX "pages_available_locales_value_idx" ON "pages_available_locales" USING btree ("value");
  CREATE INDEX "pages_status_idx" ON "pages" USING btree ("status");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "pages_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "pages_locales_locale_parent_id_unique" ON "pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "pages_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_locale_idx" ON "users" USING btree ("locale");
  CREATE INDEX "media_language_idx" ON "media" USING btree ("language");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  INSERT INTO "media_available_locales" ("order", "parent_id", "value")
    SELECT ROW_NUMBER() OVER (PARTITION BY "_parent_id" ORDER BY "_locale") - 1,
      "_parent_id", "_locale"::text::"enum_media_available_locales"
    FROM "media_locales" WHERE "alt" IS NOT NULL AND LENGTH(TRIM("alt")) > 0;`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media_available_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_available_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "media_available_locales" CASCADE;
  DROP TABLE "pages_available_locales" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_pages_fk";
  
  DROP INDEX IF EXISTS "users_locale_idx";
  DROP INDEX IF EXISTS "media_language_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_pages_id_idx";
  ALTER TABLE "users" DROP COLUMN "locale";
  ALTER TABLE "users" DROP COLUMN "currency";
  ALTER TABLE "media" DROP COLUMN "language";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pages_id";
  DROP TYPE "public"."enum_users_locale";
  DROP TYPE "public"."enum_users_currency";
  DROP TYPE "public"."enum_media_available_locales";
  DROP TYPE "public"."enum_media_language";
  DROP TYPE "public"."enum_pages_available_locales";
  DROP TYPE "public"."enum_pages_status";`);
}
