import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_forum_categories_icon" AS ENUM('news', 'music', 'clips', 'concerts', 'art', 'chat', 'vip');
  CREATE TYPE "public"."enum__forum_categories_v_version_icon" AS ENUM('news', 'music', 'clips', 'concerts', 'art', 'chat', 'vip');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'forum-hot-scores' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'forum-notification' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'forum-hot-scores' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'forum-notification' BEFORE 'schedulePublish';
  CREATE TABLE "threads_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"private_media_id" integer
  );
  
  CREATE TABLE "posts_forum_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"private_media_id" integer
  );
  
  ALTER TABLE "post_revisions" ALTER COLUMN "post_id" DROP NOT NULL;
  ALTER TABLE "private_media" ADD COLUMN "owner_id" integer;
  ALTER TABLE "forum_categories" ADD COLUMN "icon" "enum_forum_categories_icon" DEFAULT 'chat';
  ALTER TABLE "forum_categories" ADD COLUMN "last_post_at" timestamp(3) with time zone;
  ALTER TABLE "_forum_categories_v" ADD COLUMN "version_icon" "enum__forum_categories_v_version_icon" DEFAULT 'chat';
  ALTER TABLE "_forum_categories_v" ADD COLUMN "version_last_post_at" timestamp(3) with time zone;
  ALTER TABLE "threads" ADD COLUMN "markdown" varchar;
  ALTER TABLE "threads" ADD COLUMN "edited_at" timestamp(3) with time zone;
  ALTER TABLE "threads" ADD COLUMN "min_level" numeric DEFAULT 0;
  ALTER TABLE "threads" ADD COLUMN "is_vip_only" boolean DEFAULT false;
  ALTER TABLE "threads" ADD COLUMN "is_adult" boolean DEFAULT false;
  ALTER TABLE "threads" ADD COLUMN "linked_published" boolean DEFAULT true;
  ALTER TABLE "posts_forum" ADD COLUMN "markdown" varchar;
  ALTER TABLE "posts_forum" ADD COLUMN "quote" varchar;
  ALTER TABLE "posts_forum" ADD COLUMN "quoted_post_id" integer;
  ALTER TABLE "post_revisions" ADD COLUMN "thread_id" integer;
  ALTER TABLE "post_revisions" ADD COLUMN "markdown" varchar;
  ALTER TABLE "notifications" ADD COLUMN "dedupe_key" varchar;
  ALTER TABLE "threads_rels" ADD CONSTRAINT "threads_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."threads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "threads_rels" ADD CONSTRAINT "threads_rels_private_media_fk" FOREIGN KEY ("private_media_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_forum_rels" ADD CONSTRAINT "posts_forum_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts_forum"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_forum_rels" ADD CONSTRAINT "posts_forum_rels_private_media_fk" FOREIGN KEY ("private_media_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "threads_rels_order_idx" ON "threads_rels" USING btree ("order");
  CREATE INDEX "threads_rels_parent_idx" ON "threads_rels" USING btree ("parent_id");
  CREATE INDEX "threads_rels_path_idx" ON "threads_rels" USING btree ("path");
  CREATE INDEX "threads_rels_private_media_id_idx" ON "threads_rels" USING btree ("private_media_id");
  CREATE INDEX "posts_forum_rels_order_idx" ON "posts_forum_rels" USING btree ("order");
  CREATE INDEX "posts_forum_rels_parent_idx" ON "posts_forum_rels" USING btree ("parent_id");
  CREATE INDEX "posts_forum_rels_path_idx" ON "posts_forum_rels" USING btree ("path");
  CREATE INDEX "posts_forum_rels_private_media_id_idx" ON "posts_forum_rels" USING btree ("private_media_id");
  ALTER TABLE "private_media" ADD CONSTRAINT "private_media_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_forum" ADD CONSTRAINT "posts_forum_quoted_post_id_posts_forum_id_fk" FOREIGN KEY ("quoted_post_id") REFERENCES "public"."posts_forum"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "post_revisions" ADD CONSTRAINT "post_revisions_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "private_media_owner_idx" ON "private_media" USING btree ("owner_id");
  CREATE INDEX "forum_categories_icon_idx" ON "forum_categories" USING btree ("icon");
  CREATE INDEX "forum_categories_last_post_at_idx" ON "forum_categories" USING btree ("last_post_at");
  CREATE INDEX "_forum_categories_v_version_version_icon_idx" ON "_forum_categories_v" USING btree ("version_icon");
  CREATE INDEX "_forum_categories_v_version_version_last_post_at_idx" ON "_forum_categories_v" USING btree ("version_last_post_at");
  CREATE INDEX "threads_edited_at_idx" ON "threads" USING btree ("edited_at");
  CREATE INDEX "threads_min_level_idx" ON "threads" USING btree ("min_level");
  CREATE INDEX "threads_is_vip_only_idx" ON "threads" USING btree ("is_vip_only");
  CREATE INDEX "threads_is_adult_idx" ON "threads" USING btree ("is_adult");
  CREATE INDEX "threads_linked_published_idx" ON "threads" USING btree ("linked_published");
  CREATE INDEX "posts_forum_quoted_post_idx" ON "posts_forum" USING btree ("quoted_post_id");
  CREATE INDEX "post_revisions_thread_idx" ON "post_revisions" USING btree ("thread_id");
  CREATE UNIQUE INDEX "notifications_dedupe_key_idx" ON "notifications" USING btree ("dedupe_key");
  UPDATE threads SET linked_published=false WHERE linked_collection IN ('videos','tracks','events','posts','news');
  WITH RECURSIVE ancestors AS (
    SELECT id AS original_id,parent_id,depth FROM posts_forum WHERE depth>3
    UNION ALL SELECT a.original_id,p.parent_id,p.depth FROM ancestors a JOIN posts_forum p ON p.id=a.parent_id WHERE a.depth>3
  ), attachments AS (SELECT original_id,parent_id FROM ancestors WHERE depth=3)
  UPDATE posts_forum p SET quoted_post_id=p.parent_id,quote=portal_lexical_text(q.body),parent_id=a.parent_id,depth=3
    FROM attachments a,posts_forum q WHERE p.id=a.original_id AND q.id=p.parent_id;
  ALTER TABLE posts_forum ADD CONSTRAINT forum_depth_limit CHECK (depth BETWEEN 0 AND 3);
  ALTER TABLE threads ADD CONSTRAINT forum_markdown_length CHECK (char_length(markdown)<=5000);
  ALTER TABLE posts_forum ADD CONSTRAINT forum_post_markdown_length CHECK (char_length(markdown)<=5000);`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE posts_forum DROP CONSTRAINT forum_depth_limit;
   ALTER TABLE threads DROP CONSTRAINT forum_markdown_length;
   ALTER TABLE posts_forum DROP CONSTRAINT forum_post_markdown_length;
   DO $check$ BEGIN
     IF EXISTS (SELECT 1 FROM post_revisions WHERE post_id IS NULL) THEN
       RAISE EXCEPTION 'Thread revisions must be exported before rolling back the forum schema';
     END IF;
   END $check$;
   ALTER TABLE "threads_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_forum_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "threads_rels" CASCADE;
  DROP TABLE "posts_forum_rels" CASCADE;
  ALTER TABLE "private_media" DROP CONSTRAINT "private_media_owner_id_users_id_fk";
  
  ALTER TABLE "posts_forum" DROP CONSTRAINT "posts_forum_quoted_post_id_posts_forum_id_fk";
  
  ALTER TABLE "post_revisions" DROP CONSTRAINT "post_revisions_thread_id_threads_id_fk";
  
  DROP INDEX "private_media_owner_idx";
  DROP INDEX "forum_categories_icon_idx";
  DROP INDEX "forum_categories_last_post_at_idx";
  DROP INDEX "_forum_categories_v_version_version_icon_idx";
  DROP INDEX "_forum_categories_v_version_version_last_post_at_idx";
  DROP INDEX "threads_edited_at_idx";
  DROP INDEX "threads_min_level_idx";
  DROP INDEX "threads_is_vip_only_idx";
  DROP INDEX "threads_is_adult_idx";
  DROP INDEX "threads_linked_published_idx";
  DROP INDEX "posts_forum_quoted_post_idx";
  DROP INDEX "post_revisions_thread_idx";
  DROP INDEX "notifications_dedupe_key_idx";
  ALTER TABLE "post_revisions" ALTER COLUMN "post_id" SET NOT NULL;
  ALTER TABLE "private_media" DROP COLUMN "owner_id";
  ALTER TABLE "forum_categories" DROP COLUMN "icon";
  ALTER TABLE "forum_categories" DROP COLUMN "last_post_at";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "version_icon";
  ALTER TABLE "_forum_categories_v" DROP COLUMN "version_last_post_at";
  ALTER TABLE "threads" DROP COLUMN "markdown";
  ALTER TABLE "threads" DROP COLUMN "edited_at";
  ALTER TABLE "threads" DROP COLUMN "min_level";
  ALTER TABLE "threads" DROP COLUMN "is_vip_only";
  ALTER TABLE "threads" DROP COLUMN "is_adult";
  ALTER TABLE "threads" DROP COLUMN "linked_published";
  ALTER TABLE "posts_forum" DROP COLUMN "markdown";
  ALTER TABLE "posts_forum" DROP COLUMN "quote";
  ALTER TABLE "posts_forum" DROP COLUMN "quoted_post_id";
  ALTER TABLE "post_revisions" DROP COLUMN "thread_id";
  ALTER TABLE "post_revisions" DROP COLUMN "markdown";
  ALTER TABLE "notifications" DROP COLUMN "dedupe_key";
  DROP TYPE "public"."enum_forum_categories_icon";
  DROP TYPE "public"."enum__forum_categories_v_version_icon";`);
}
