import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_threads_linked_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_threads_linked_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  ALTER TYPE "public"."enum_reactions_target_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_reactions_target_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  ALTER TYPE "public"."enum_favorites_target_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_favorites_target_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  ALTER TYPE "public"."enum_xp_events_subject_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_xp_events_subject_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  ALTER TYPE "public"."enum_reports_target_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_reports_target_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  ALTER TYPE "public"."enum_moderation_actions_target_collection" ADD VALUE 'news' BEFORE 'threads';
  ALTER TYPE "public"."enum_moderation_actions_target_collection" ADD VALUE 'galleryItems' BEFORE 'threads';
  CREATE TABLE "pages_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_pull_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"attribution" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_course_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"button_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_image" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_pull_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"attribution" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_course_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"button_label" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_image" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_pull_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"attribution" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_course_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"button_label" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_image" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_callout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_pull_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"attribution" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_course_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"button_label" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_image" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  DROP INDEX "posts_legacy_id_idx";
  ALTER TABLE "albums" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_albums_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "tracks" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_tracks_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "videos" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "videos_locales" ADD COLUMN "transcript" jsonb;
  ALTER TABLE "_videos_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "_videos_v_locales" ADD COLUMN "version_transcript" jsonb;
  ALTER TABLE "gallery_albums" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_gallery_albums_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "gallery_items" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_gallery_items_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "events" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_events_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "posts" ADD COLUMN "migration_notes" jsonb;
  ALTER TABLE "posts" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_posts_v" ADD COLUMN "version_migration_notes" jsonb;
  ALTER TABLE "_posts_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "post_categories" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_post_categories_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "news" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_news_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "pages" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_pages_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "faqs" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_faqs_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "reels" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_reels_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "courses" ADD COLUMN "legacy_url" varchar;
  ALTER TABLE "courses" ADD COLUMN "legacy_id" varchar;
  ALTER TABLE "courses" ADD COLUMN "migration_notes" jsonb;
  ALTER TABLE "courses" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_courses_v" ADD COLUMN "version_legacy_url" varchar;
  ALTER TABLE "_courses_v" ADD COLUMN "version_legacy_id" varchar;
  ALTER TABLE "_courses_v" ADD COLUMN "version_migration_notes" jsonb;
  ALTER TABLE "_courses_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "product_categories" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_product_categories_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "products" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_products_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "forum_categories" ADD COLUMN "is_hidden" boolean DEFAULT false;
  ALTER TABLE "forum_categories" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_forum_categories_v" ADD COLUMN "version_is_hidden" boolean DEFAULT false;
  ALTER TABLE "_forum_categories_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "contests" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_contests_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "announcements" ADD COLUMN "single_language" boolean DEFAULT false;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_single_language" boolean DEFAULT false;
  ALTER TABLE "pages_blocks_callout" ADD CONSTRAINT "pages_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_pull_quote" ADD CONSTRAINT "pages_blocks_pull_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery" ADD CONSTRAINT "pages_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_course_c_t_a" ADD CONSTRAINT "pages_blocks_course_c_t_a_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_course_c_t_a" ADD CONSTRAINT "pages_blocks_course_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_image" ADD CONSTRAINT "pages_blocks_image_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_image" ADD CONSTRAINT "pages_blocks_image_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_embed" ADD CONSTRAINT "pages_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_callout" ADD CONSTRAINT "_pages_v_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_pull_quote" ADD CONSTRAINT "_pages_v_blocks_pull_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery" ADD CONSTRAINT "_pages_v_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_course_c_t_a" ADD CONSTRAINT "_pages_v_blocks_course_c_t_a_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_course_c_t_a" ADD CONSTRAINT "_pages_v_blocks_course_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image" ADD CONSTRAINT "_pages_v_blocks_image_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image" ADD CONSTRAINT "_pages_v_blocks_image_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_embed" ADD CONSTRAINT "_pages_v_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_callout" ADD CONSTRAINT "courses_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_pull_quote" ADD CONSTRAINT "courses_blocks_pull_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_gallery" ADD CONSTRAINT "courses_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_course_c_t_a" ADD CONSTRAINT "courses_blocks_course_c_t_a_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_course_c_t_a" ADD CONSTRAINT "courses_blocks_course_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_image" ADD CONSTRAINT "courses_blocks_image_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_image" ADD CONSTRAINT "courses_blocks_image_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_embed" ADD CONSTRAINT "courses_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_callout" ADD CONSTRAINT "_courses_v_blocks_callout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_pull_quote" ADD CONSTRAINT "_courses_v_blocks_pull_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_gallery" ADD CONSTRAINT "_courses_v_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_course_c_t_a" ADD CONSTRAINT "_courses_v_blocks_course_c_t_a_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_course_c_t_a" ADD CONSTRAINT "_courses_v_blocks_course_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_image" ADD CONSTRAINT "_courses_v_blocks_image_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_image" ADD CONSTRAINT "_courses_v_blocks_image_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_embed" ADD CONSTRAINT "_courses_v_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_callout_order_idx" ON "pages_blocks_callout" USING btree ("_order");
  CREATE INDEX "pages_blocks_callout_parent_id_idx" ON "pages_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_callout_path_idx" ON "pages_blocks_callout" USING btree ("_path");
  CREATE INDEX "pages_blocks_callout_locale_idx" ON "pages_blocks_callout" USING btree ("_locale");
  CREATE INDEX "pages_blocks_callout_title_idx" ON "pages_blocks_callout" USING btree ("title");
  CREATE INDEX "pages_blocks_pull_quote_order_idx" ON "pages_blocks_pull_quote" USING btree ("_order");
  CREATE INDEX "pages_blocks_pull_quote_parent_id_idx" ON "pages_blocks_pull_quote" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_pull_quote_path_idx" ON "pages_blocks_pull_quote" USING btree ("_path");
  CREATE INDEX "pages_blocks_pull_quote_locale_idx" ON "pages_blocks_pull_quote" USING btree ("_locale");
  CREATE INDEX "pages_blocks_pull_quote_attribution_idx" ON "pages_blocks_pull_quote" USING btree ("attribution");
  CREATE INDEX "pages_blocks_gallery_order_idx" ON "pages_blocks_gallery" USING btree ("_order");
  CREATE INDEX "pages_blocks_gallery_parent_id_idx" ON "pages_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_gallery_path_idx" ON "pages_blocks_gallery" USING btree ("_path");
  CREATE INDEX "pages_blocks_gallery_locale_idx" ON "pages_blocks_gallery" USING btree ("_locale");
  CREATE INDEX "pages_blocks_course_c_t_a_order_idx" ON "pages_blocks_course_c_t_a" USING btree ("_order");
  CREATE INDEX "pages_blocks_course_c_t_a_parent_id_idx" ON "pages_blocks_course_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_course_c_t_a_path_idx" ON "pages_blocks_course_c_t_a" USING btree ("_path");
  CREATE INDEX "pages_blocks_course_c_t_a_locale_idx" ON "pages_blocks_course_c_t_a" USING btree ("_locale");
  CREATE INDEX "pages_blocks_course_c_t_a_course_idx" ON "pages_blocks_course_c_t_a" USING btree ("course_id");
  CREATE INDEX "pages_blocks_course_c_t_a_button_label_idx" ON "pages_blocks_course_c_t_a" USING btree ("button_label");
  CREATE INDEX "pages_blocks_image_order_idx" ON "pages_blocks_image" USING btree ("_order");
  CREATE INDEX "pages_blocks_image_parent_id_idx" ON "pages_blocks_image" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_image_path_idx" ON "pages_blocks_image" USING btree ("_path");
  CREATE INDEX "pages_blocks_image_locale_idx" ON "pages_blocks_image" USING btree ("_locale");
  CREATE INDEX "pages_blocks_image_image_idx" ON "pages_blocks_image" USING btree ("image_id");
  CREATE INDEX "pages_blocks_image_caption_idx" ON "pages_blocks_image" USING btree ("caption");
  CREATE INDEX "pages_blocks_embed_order_idx" ON "pages_blocks_embed" USING btree ("_order");
  CREATE INDEX "pages_blocks_embed_parent_id_idx" ON "pages_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_embed_path_idx" ON "pages_blocks_embed" USING btree ("_path");
  CREATE INDEX "pages_blocks_embed_locale_idx" ON "pages_blocks_embed" USING btree ("_locale");
  CREATE INDEX "pages_blocks_embed_url_idx" ON "pages_blocks_embed" USING btree ("url");
  CREATE INDEX "pages_blocks_embed_title_idx" ON "pages_blocks_embed" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_callout_order_idx" ON "_pages_v_blocks_callout" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_callout_parent_id_idx" ON "_pages_v_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_callout_path_idx" ON "_pages_v_blocks_callout" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_callout_locale_idx" ON "_pages_v_blocks_callout" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_callout_title_idx" ON "_pages_v_blocks_callout" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_pull_quote_order_idx" ON "_pages_v_blocks_pull_quote" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_pull_quote_parent_id_idx" ON "_pages_v_blocks_pull_quote" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_pull_quote_path_idx" ON "_pages_v_blocks_pull_quote" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_pull_quote_locale_idx" ON "_pages_v_blocks_pull_quote" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_pull_quote_attribution_idx" ON "_pages_v_blocks_pull_quote" USING btree ("attribution");
  CREATE INDEX "_pages_v_blocks_gallery_order_idx" ON "_pages_v_blocks_gallery" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_gallery_parent_id_idx" ON "_pages_v_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_gallery_path_idx" ON "_pages_v_blocks_gallery" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_gallery_locale_idx" ON "_pages_v_blocks_gallery" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_order_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_parent_id_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_path_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_locale_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_course_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("course_id");
  CREATE INDEX "_pages_v_blocks_course_c_t_a_button_label_idx" ON "_pages_v_blocks_course_c_t_a" USING btree ("button_label");
  CREATE INDEX "_pages_v_blocks_image_order_idx" ON "_pages_v_blocks_image" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_image_parent_id_idx" ON "_pages_v_blocks_image" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_image_path_idx" ON "_pages_v_blocks_image" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_image_locale_idx" ON "_pages_v_blocks_image" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_image_image_idx" ON "_pages_v_blocks_image" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_image_caption_idx" ON "_pages_v_blocks_image" USING btree ("caption");
  CREATE INDEX "_pages_v_blocks_embed_order_idx" ON "_pages_v_blocks_embed" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_embed_parent_id_idx" ON "_pages_v_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_embed_path_idx" ON "_pages_v_blocks_embed" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_embed_locale_idx" ON "_pages_v_blocks_embed" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_embed_url_idx" ON "_pages_v_blocks_embed" USING btree ("url");
  CREATE INDEX "_pages_v_blocks_embed_title_idx" ON "_pages_v_blocks_embed" USING btree ("title");
  CREATE INDEX "courses_blocks_callout_order_idx" ON "courses_blocks_callout" USING btree ("_order");
  CREATE INDEX "courses_blocks_callout_parent_id_idx" ON "courses_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_callout_path_idx" ON "courses_blocks_callout" USING btree ("_path");
  CREATE INDEX "courses_blocks_callout_locale_idx" ON "courses_blocks_callout" USING btree ("_locale");
  CREATE INDEX "courses_blocks_callout_title_idx" ON "courses_blocks_callout" USING btree ("title");
  CREATE INDEX "courses_blocks_pull_quote_order_idx" ON "courses_blocks_pull_quote" USING btree ("_order");
  CREATE INDEX "courses_blocks_pull_quote_parent_id_idx" ON "courses_blocks_pull_quote" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_pull_quote_path_idx" ON "courses_blocks_pull_quote" USING btree ("_path");
  CREATE INDEX "courses_blocks_pull_quote_locale_idx" ON "courses_blocks_pull_quote" USING btree ("_locale");
  CREATE INDEX "courses_blocks_pull_quote_attribution_idx" ON "courses_blocks_pull_quote" USING btree ("attribution");
  CREATE INDEX "courses_blocks_gallery_order_idx" ON "courses_blocks_gallery" USING btree ("_order");
  CREATE INDEX "courses_blocks_gallery_parent_id_idx" ON "courses_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_gallery_path_idx" ON "courses_blocks_gallery" USING btree ("_path");
  CREATE INDEX "courses_blocks_gallery_locale_idx" ON "courses_blocks_gallery" USING btree ("_locale");
  CREATE INDEX "courses_blocks_course_c_t_a_order_idx" ON "courses_blocks_course_c_t_a" USING btree ("_order");
  CREATE INDEX "courses_blocks_course_c_t_a_parent_id_idx" ON "courses_blocks_course_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_course_c_t_a_path_idx" ON "courses_blocks_course_c_t_a" USING btree ("_path");
  CREATE INDEX "courses_blocks_course_c_t_a_locale_idx" ON "courses_blocks_course_c_t_a" USING btree ("_locale");
  CREATE INDEX "courses_blocks_course_c_t_a_course_idx" ON "courses_blocks_course_c_t_a" USING btree ("course_id");
  CREATE INDEX "courses_blocks_course_c_t_a_button_label_idx" ON "courses_blocks_course_c_t_a" USING btree ("button_label");
  CREATE INDEX "courses_blocks_image_order_idx" ON "courses_blocks_image" USING btree ("_order");
  CREATE INDEX "courses_blocks_image_parent_id_idx" ON "courses_blocks_image" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_image_path_idx" ON "courses_blocks_image" USING btree ("_path");
  CREATE INDEX "courses_blocks_image_locale_idx" ON "courses_blocks_image" USING btree ("_locale");
  CREATE INDEX "courses_blocks_image_image_idx" ON "courses_blocks_image" USING btree ("image_id");
  CREATE INDEX "courses_blocks_image_caption_idx" ON "courses_blocks_image" USING btree ("caption");
  CREATE INDEX "courses_blocks_embed_order_idx" ON "courses_blocks_embed" USING btree ("_order");
  CREATE INDEX "courses_blocks_embed_parent_id_idx" ON "courses_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_embed_path_idx" ON "courses_blocks_embed" USING btree ("_path");
  CREATE INDEX "courses_blocks_embed_locale_idx" ON "courses_blocks_embed" USING btree ("_locale");
  CREATE INDEX "courses_blocks_embed_url_idx" ON "courses_blocks_embed" USING btree ("url");
  CREATE INDEX "courses_blocks_embed_title_idx" ON "courses_blocks_embed" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_callout_order_idx" ON "_courses_v_blocks_callout" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_callout_parent_id_idx" ON "_courses_v_blocks_callout" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_callout_path_idx" ON "_courses_v_blocks_callout" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_callout_locale_idx" ON "_courses_v_blocks_callout" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_callout_title_idx" ON "_courses_v_blocks_callout" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_pull_quote_order_idx" ON "_courses_v_blocks_pull_quote" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_pull_quote_parent_id_idx" ON "_courses_v_blocks_pull_quote" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_pull_quote_path_idx" ON "_courses_v_blocks_pull_quote" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_pull_quote_locale_idx" ON "_courses_v_blocks_pull_quote" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_pull_quote_attribution_idx" ON "_courses_v_blocks_pull_quote" USING btree ("attribution");
  CREATE INDEX "_courses_v_blocks_gallery_order_idx" ON "_courses_v_blocks_gallery" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_gallery_parent_id_idx" ON "_courses_v_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_gallery_path_idx" ON "_courses_v_blocks_gallery" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_gallery_locale_idx" ON "_courses_v_blocks_gallery" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_order_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_parent_id_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_path_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_locale_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_course_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("course_id");
  CREATE INDEX "_courses_v_blocks_course_c_t_a_button_label_idx" ON "_courses_v_blocks_course_c_t_a" USING btree ("button_label");
  CREATE INDEX "_courses_v_blocks_image_order_idx" ON "_courses_v_blocks_image" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_image_parent_id_idx" ON "_courses_v_blocks_image" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_image_path_idx" ON "_courses_v_blocks_image" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_image_locale_idx" ON "_courses_v_blocks_image" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_image_image_idx" ON "_courses_v_blocks_image" USING btree ("image_id");
  CREATE INDEX "_courses_v_blocks_image_caption_idx" ON "_courses_v_blocks_image" USING btree ("caption");
  CREATE INDEX "_courses_v_blocks_embed_order_idx" ON "_courses_v_blocks_embed" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_embed_parent_id_idx" ON "_courses_v_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_embed_path_idx" ON "_courses_v_blocks_embed" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_embed_locale_idx" ON "_courses_v_blocks_embed" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_embed_url_idx" ON "_courses_v_blocks_embed" USING btree ("url");
  CREATE INDEX "_courses_v_blocks_embed_title_idx" ON "_courses_v_blocks_embed" USING btree ("title");
  CREATE INDEX "albums_single_language_idx" ON "albums" USING btree ("single_language");
  CREATE INDEX "_albums_v_version_version_single_language_idx" ON "_albums_v" USING btree ("version_single_language");
  CREATE INDEX "tracks_single_language_idx" ON "tracks" USING btree ("single_language");
  CREATE INDEX "_tracks_v_version_version_single_language_idx" ON "_tracks_v" USING btree ("version_single_language");
  CREATE INDEX "videos_single_language_idx" ON "videos" USING btree ("single_language");
  CREATE INDEX "_videos_v_version_version_single_language_idx" ON "_videos_v" USING btree ("version_single_language");
  CREATE INDEX "gallery_albums_single_language_idx" ON "gallery_albums" USING btree ("single_language");
  CREATE INDEX "_gallery_albums_v_version_version_single_language_idx" ON "_gallery_albums_v" USING btree ("version_single_language");
  CREATE INDEX "gallery_items_single_language_idx" ON "gallery_items" USING btree ("single_language");
  CREATE INDEX "_gallery_items_v_version_version_single_language_idx" ON "_gallery_items_v" USING btree ("version_single_language");
  CREATE INDEX "events_single_language_idx" ON "events" USING btree ("single_language");
  CREATE INDEX "_events_v_version_version_single_language_idx" ON "_events_v" USING btree ("version_single_language");
  CREATE INDEX "posts_single_language_idx" ON "posts" USING btree ("single_language");
  CREATE INDEX "_posts_v_version_version_single_language_idx" ON "_posts_v" USING btree ("version_single_language");
  CREATE INDEX "post_categories_single_language_idx" ON "post_categories" USING btree ("single_language");
  CREATE INDEX "_post_categories_v_version_version_single_language_idx" ON "_post_categories_v" USING btree ("version_single_language");
  CREATE INDEX "news_single_language_idx" ON "news" USING btree ("single_language");
  CREATE INDEX "_news_v_version_version_single_language_idx" ON "_news_v" USING btree ("version_single_language");
  CREATE INDEX "pages_single_language_idx" ON "pages" USING btree ("single_language");
  CREATE INDEX "_pages_v_version_version_single_language_idx" ON "_pages_v" USING btree ("version_single_language");
  CREATE INDEX "faqs_single_language_idx" ON "faqs" USING btree ("single_language");
  CREATE INDEX "_faqs_v_version_version_single_language_idx" ON "_faqs_v" USING btree ("version_single_language");
  CREATE INDEX "reels_single_language_idx" ON "reels" USING btree ("single_language");
  CREATE INDEX "_reels_v_version_version_single_language_idx" ON "_reels_v" USING btree ("version_single_language");
  CREATE INDEX "courses_legacy_url_idx" ON "courses" USING btree ("legacy_url");
  CREATE UNIQUE INDEX "courses_legacy_id_idx" ON "courses" USING btree ("legacy_id");
  CREATE INDEX "courses_single_language_idx" ON "courses" USING btree ("single_language");
  CREATE INDEX "_courses_v_version_version_legacy_url_idx" ON "_courses_v" USING btree ("version_legacy_url");
  CREATE INDEX "_courses_v_version_version_legacy_id_idx" ON "_courses_v" USING btree ("version_legacy_id");
  CREATE INDEX "_courses_v_version_version_single_language_idx" ON "_courses_v" USING btree ("version_single_language");
  CREATE INDEX "product_categories_single_language_idx" ON "product_categories" USING btree ("single_language");
  CREATE INDEX "_product_categories_v_version_version_single_language_idx" ON "_product_categories_v" USING btree ("version_single_language");
  CREATE INDEX "products_single_language_idx" ON "products" USING btree ("single_language");
  CREATE INDEX "_products_v_version_version_single_language_idx" ON "_products_v" USING btree ("version_single_language");
  CREATE INDEX "forum_categories_is_hidden_idx" ON "forum_categories" USING btree ("is_hidden");
  CREATE INDEX "forum_categories_single_language_idx" ON "forum_categories" USING btree ("single_language");
  CREATE INDEX "_forum_categories_v_version_version_is_hidden_idx" ON "_forum_categories_v" USING btree ("version_is_hidden");
  CREATE INDEX "_forum_categories_v_version_version_single_language_idx" ON "_forum_categories_v" USING btree ("version_single_language");
  CREATE UNIQUE INDEX "linkedCollection_linkedId_idx" ON "threads" USING btree ("linked_collection","linked_id");
  CREATE INDEX "contests_single_language_idx" ON "contests" USING btree ("single_language");
  CREATE INDEX "_contests_v_version_version_single_language_idx" ON "_contests_v" USING btree ("version_single_language");
  CREATE INDEX "announcements_single_language_idx" ON "announcements" USING btree ("single_language");
  CREATE INDEX "_announcements_v_version_version_single_language_idx" ON "_announcements_v" USING btree ("version_single_language");
  CREATE UNIQUE INDEX "posts_legacy_id_idx" ON "posts" USING btree ("legacy_id");`);
  await db.execute(sql`UPDATE "albums" SET "single_language" = true; UPDATE "_albums_v" SET "version_single_language" = true;
UPDATE "tracks" SET "single_language" = true; UPDATE "_tracks_v" SET "version_single_language" = true;
UPDATE "videos" SET "single_language" = true; UPDATE "_videos_v" SET "version_single_language" = true;
UPDATE "gallery_albums" SET "single_language" = true; UPDATE "_gallery_albums_v" SET "version_single_language" = true;
UPDATE "gallery_items" SET "single_language" = true; UPDATE "_gallery_items_v" SET "version_single_language" = true;
UPDATE "events" SET "single_language" = true; UPDATE "_events_v" SET "version_single_language" = true;
UPDATE "posts" SET "single_language" = true; UPDATE "_posts_v" SET "version_single_language" = true;
UPDATE "post_categories" SET "single_language" = true; UPDATE "_post_categories_v" SET "version_single_language" = true;
UPDATE "news" SET "single_language" = true; UPDATE "_news_v" SET "version_single_language" = true;
UPDATE "pages" SET "single_language" = true; UPDATE "_pages_v" SET "version_single_language" = true;
UPDATE "faqs" SET "single_language" = true; UPDATE "_faqs_v" SET "version_single_language" = true;
UPDATE "reels" SET "single_language" = true; UPDATE "_reels_v" SET "version_single_language" = true;
UPDATE "courses" SET "single_language" = true; UPDATE "_courses_v" SET "version_single_language" = true;
UPDATE "product_categories" SET "single_language" = true; UPDATE "_product_categories_v" SET "version_single_language" = true;
UPDATE "products" SET "single_language" = true; UPDATE "_products_v" SET "version_single_language" = true;
UPDATE "forum_categories" SET "single_language" = true; UPDATE "_forum_categories_v" SET "version_single_language" = true;
UPDATE "contests" SET "single_language" = true; UPDATE "_contests_v" SET "version_single_language" = true;
UPDATE "announcements" SET "single_language" = true; UPDATE "_announcements_v" SET "version_single_language" = true;
`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_callout" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_pull_quote" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_gallery" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_course_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_image" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_callout" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_pull_quote" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_gallery" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_course_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_image" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_callout" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_pull_quote" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_gallery" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_course_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_image" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_callout" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_pull_quote" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_gallery" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_course_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_image" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_embed" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_callout" CASCADE;
  DROP TABLE "pages_blocks_pull_quote" CASCADE;
  DROP TABLE "pages_blocks_gallery" CASCADE;
  DROP TABLE "pages_blocks_course_c_t_a" CASCADE;
  DROP TABLE "pages_blocks_image" CASCADE;
  DROP TABLE "pages_blocks_embed" CASCADE;
  DROP TABLE "_pages_v_blocks_callout" CASCADE;
  DROP TABLE "_pages_v_blocks_pull_quote" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery" CASCADE;
  DROP TABLE "_pages_v_blocks_course_c_t_a" CASCADE;
  DROP TABLE "_pages_v_blocks_image" CASCADE;
  DROP TABLE "_pages_v_blocks_embed" CASCADE;
  DROP TABLE "courses_blocks_callout" CASCADE;
  DROP TABLE "courses_blocks_pull_quote" CASCADE;
  DROP TABLE "courses_blocks_gallery" CASCADE;
  DROP TABLE "courses_blocks_course_c_t_a" CASCADE;
  DROP TABLE "courses_blocks_image" CASCADE;
  DROP TABLE "courses_blocks_embed" CASCADE;
  DROP TABLE "_courses_v_blocks_callout" CASCADE;
  DROP TABLE "_courses_v_blocks_pull_quote" CASCADE;
  DROP TABLE "_courses_v_blocks_gallery" CASCADE;
  DROP TABLE "_courses_v_blocks_course_c_t_a" CASCADE;
  DROP TABLE "_courses_v_blocks_image" CASCADE;
  DROP TABLE "_courses_v_blocks_embed" CASCADE;
  ALTER TABLE "threads" ALTER COLUMN "linked_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_threads_linked_collection";
  CREATE TYPE "public"."enum_threads_linked_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "threads" ALTER COLUMN "linked_collection" SET DATA TYPE "public"."enum_threads_linked_collection" USING "linked_collection"::"public"."enum_threads_linked_collection";
  ALTER TABLE "reactions" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_reactions_target_collection";
  CREATE TYPE "public"."enum_reactions_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "reactions" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_reactions_target_collection" USING "target_collection"::"public"."enum_reactions_target_collection";
  ALTER TABLE "favorites" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_favorites_target_collection";
  CREATE TYPE "public"."enum_favorites_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "favorites" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_favorites_target_collection" USING "target_collection"::"public"."enum_favorites_target_collection";
  ALTER TABLE "xp_events" ALTER COLUMN "subject_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_xp_events_subject_collection";
  CREATE TYPE "public"."enum_xp_events_subject_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "xp_events" ALTER COLUMN "subject_collection" SET DATA TYPE "public"."enum_xp_events_subject_collection" USING "subject_collection"::"public"."enum_xp_events_subject_collection";
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_reports_target_collection";
  CREATE TYPE "public"."enum_reports_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_reports_target_collection" USING "target_collection"::"public"."enum_reports_target_collection";
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_moderation_actions_target_collection";
  CREATE TYPE "public"."enum_moderation_actions_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_moderation_actions_target_collection" USING "target_collection"::"public"."enum_moderation_actions_target_collection";
  DROP INDEX "albums_single_language_idx";
  DROP INDEX "_albums_v_version_version_single_language_idx";
  DROP INDEX "tracks_single_language_idx";
  DROP INDEX "_tracks_v_version_version_single_language_idx";
  DROP INDEX "videos_single_language_idx";
  DROP INDEX "_videos_v_version_version_single_language_idx";
  DROP INDEX "gallery_albums_single_language_idx";
  DROP INDEX "_gallery_albums_v_version_version_single_language_idx";
  DROP INDEX "gallery_items_single_language_idx";
  DROP INDEX "_gallery_items_v_version_version_single_language_idx";
  DROP INDEX "events_single_language_idx";
  DROP INDEX "_events_v_version_version_single_language_idx";
  DROP INDEX "posts_single_language_idx";
  DROP INDEX "_posts_v_version_version_single_language_idx";
  DROP INDEX "post_categories_single_language_idx";
  DROP INDEX "_post_categories_v_version_version_single_language_idx";
  DROP INDEX "news_single_language_idx";
  DROP INDEX "_news_v_version_version_single_language_idx";
  DROP INDEX "pages_single_language_idx";
  DROP INDEX "_pages_v_version_version_single_language_idx";
  DROP INDEX "faqs_single_language_idx";
  DROP INDEX "_faqs_v_version_version_single_language_idx";
  DROP INDEX "reels_single_language_idx";
  DROP INDEX "_reels_v_version_version_single_language_idx";
  DROP INDEX "courses_legacy_url_idx";
  DROP INDEX "courses_legacy_id_idx";
  DROP INDEX "courses_single_language_idx";
  DROP INDEX "_courses_v_version_version_legacy_url_idx";
  DROP INDEX "_courses_v_version_version_legacy_id_idx";
  DROP INDEX "_courses_v_version_version_single_language_idx";
  DROP INDEX "product_categories_single_language_idx";
  DROP INDEX "_product_categories_v_version_version_single_language_idx";
  DROP INDEX "products_single_language_idx";
  DROP INDEX "_products_v_version_version_single_language_idx";
  DROP INDEX "forum_categories_is_hidden_idx";
  DROP INDEX "forum_categories_single_language_idx";
  DROP INDEX "_forum_categories_v_version_version_is_hidden_idx";
  DROP INDEX "_forum_categories_v_version_version_single_language_idx";
  DROP INDEX "linkedCollection_linkedId_idx";
  DROP INDEX "contests_single_language_idx";
  DROP INDEX "_contests_v_version_version_single_language_idx";
  DROP INDEX "announcements_single_language_idx";
  DROP INDEX "_announcements_v_version_version_single_language_idx";
  DROP INDEX "posts_legacy_id_idx";
  CREATE INDEX "posts_legacy_id_idx" ON "posts" USING btree ("legacy_id");
  ALTER TABLE "albums" DROP COLUMN "single_language";
  ALTER TABLE "_albums_v" DROP COLUMN "version_single_language";
  ALTER TABLE "tracks" DROP COLUMN "single_language";
  ALTER TABLE "_tracks_v" DROP COLUMN "version_single_language";
  ALTER TABLE "videos" DROP COLUMN "single_language";
  ALTER TABLE "videos_locales" DROP COLUMN "transcript";
  ALTER TABLE "_videos_v" DROP COLUMN "version_single_language";
  ALTER TABLE "_videos_v_locales" DROP COLUMN "version_transcript";
  ALTER TABLE "gallery_albums" DROP COLUMN "single_language";
  ALTER TABLE "_gallery_albums_v" DROP COLUMN "version_single_language";
  ALTER TABLE "gallery_items" DROP COLUMN "single_language";
  ALTER TABLE "_gallery_items_v" DROP COLUMN "version_single_language";
  ALTER TABLE "events" DROP COLUMN "single_language";
  ALTER TABLE "_events_v" DROP COLUMN "version_single_language";
  ALTER TABLE "posts" DROP COLUMN "migration_notes";
  ALTER TABLE "posts" DROP COLUMN "single_language";
  ALTER TABLE "_posts_v" DROP COLUMN "version_migration_notes";
  ALTER TABLE "_posts_v" DROP COLUMN "version_single_language";
  ALTER TABLE "post_categories" DROP COLUMN "single_language";
  ALTER TABLE "_post_categories_v" DROP COLUMN "version_single_language";
  ALTER TABLE "news" DROP COLUMN "single_language";
  ALTER TABLE "_news_v" DROP COLUMN "version_single_language";
  ALTER TABLE "pages" DROP COLUMN "single_language";
  ALTER TABLE "_pages_v" DROP COLUMN "version_single_language";
  ALTER TABLE "faqs" DROP COLUMN "single_language";
  ALTER TABLE "_faqs_v" DROP COLUMN "version_single_language";
  ALTER TABLE "reels" DROP COLUMN "single_language";
  ALTER TABLE "_reels_v" DROP COLUMN "version_single_language";
  ALTER TABLE "courses" DROP COLUMN "legacy_url";
  ALTER TABLE "courses" DROP COLUMN "legacy_id";
  ALTER TABLE "courses" DROP COLUMN "migration_notes";
  ALTER TABLE "courses" DROP COLUMN "single_language";
  ALTER TABLE "_courses_v" DROP COLUMN "version_legacy_url";
  ALTER TABLE "_courses_v" DROP COLUMN "version_legacy_id";
  ALTER TABLE "_courses_v" DROP COLUMN "version_migration_notes";
  ALTER TABLE "_courses_v" DROP COLUMN "version_single_language";
  ALTER TABLE "product_categories" DROP COLUMN "single_language";
  ALTER TABLE "_product_categories_v" DROP COLUMN "version_single_language";
  ALTER TABLE "products" DROP COLUMN "single_language";
  ALTER TABLE "_products_v" DROP COLUMN "version_single_language";
  ALTER TABLE "forum_categories" DROP COLUMN "is_hidden";
  ALTER TABLE "forum_categories" DROP COLUMN "single_language";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "version_is_hidden";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "version_single_language";
  ALTER TABLE "contests" DROP COLUMN "single_language";
  ALTER TABLE "_contests_v" DROP COLUMN "version_single_language";
  ALTER TABLE "announcements" DROP COLUMN "single_language";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_single_language";`);
}
