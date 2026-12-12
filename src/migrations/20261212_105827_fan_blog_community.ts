import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_posts_series" AS ENUM('stories', 'answers', 'archive', 'backstage', 'fans', 'together', 'week');
  CREATE TYPE "public"."enum_posts_format" AS ENUM('personal', 'backstage', 'photo', 'video', 'answers', 'projects');
  CREATE TYPE "public"."enum__posts_v_version_series" AS ENUM('stories', 'answers', 'archive', 'backstage', 'fans', 'together', 'week');
  CREATE TYPE "public"."enum__posts_v_version_format" AS ENUM('personal', 'backstage', 'photo', 'video', 'answers', 'projects');
  CREATE TYPE "public"."enum_pages_home_presentation" AS ENUM('feed', 'blocks');
  CREATE TYPE "public"."enum__pages_v_version_home_presentation" AS ENUM('feed', 'blocks');
  CREATE TYPE "public"."enum_chat_messages_language" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_chat_messages_status" AS ENUM('visible', 'pending', 'hidden');
  CREATE TYPE "public"."enum_polls_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__polls_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__polls_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_fan_questions_language" AS ENUM('ru', 'uk', 'other');
  CREATE TYPE "public"."enum_fan_questions_status" AS ENUM('visible', 'pending', 'hidden');
  CREATE TYPE "public"."enum_question_answers_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__question_answers_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__question_answers_v_published_locale" AS ENUM('ru', 'uk');
  ALTER TYPE "public"."enum_reports_target_collection" ADD VALUE 'fanQuestions';
  ALTER TYPE "public"."enum_reports_target_collection" ADD VALUE 'chatMessages';
  ALTER TYPE "public"."enum_moderation_actions_target_collection" ADD VALUE 'fanQuestions';
  ALTER TYPE "public"."enum_moderation_actions_target_collection" ADD VALUE 'chatMessages';
  ALTER TYPE "public"."enum_site_settings_feature_overrides_feature" ADD VALUE 'chat' BEFORE 'realtime';
  ALTER TYPE "public"."enum_site_settings_feature_overrides_feature" ADD VALUE 'questions' BEFORE 'realtime';
  ALTER TYPE "public"."enum_site_settings_feature_overrides_feature" ADD VALUE 'polls' BEFORE 'realtime';
  CREATE TABLE "chat_messages" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "moderation_reasons" jsonb,
    "moderation_priority" numeric DEFAULT 3,
    "moderation_fingerprint" varchar,
    "moderation_approved_at" timestamp(3) with time zone,
    "author_id" integer NOT NULL,
    "text" varchar NOT NULL,
    "language" "enum_chat_messages_language" NOT NULL,
    "reply_to_id" integer,
    "client_key" varchar NOT NULL,
    "is_official" boolean DEFAULT false NOT NULL,
    "status" "enum_chat_messages_status" DEFAULT 'pending' NOT NULL,
    "deleted_at" timestamp(3) with time zone,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "polls_options" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL
  );

  CREATE TABLE "polls_options_locales" (
    "label" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" varchar NOT NULL
  );

  CREATE TABLE "polls" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "ends_at" timestamp(3) with time zone,
    "result_post_id" integer,
    "published_at" timestamp(3) with time zone,
    "min_level" numeric DEFAULT 0,
    "single_language" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "deleted_at" timestamp(3) with time zone,
    "_status" "enum_polls_status" DEFAULT 'draft'
  );

  CREATE TABLE "polls_locales" (
    "title" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" integer NOT NULL
  );

  CREATE TABLE "_polls_v_version_options" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "_uuid" varchar
  );

  CREATE TABLE "_polls_v_version_options_locales" (
    "label" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" integer NOT NULL
  );

  CREATE TABLE "_polls_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_demo" boolean DEFAULT false,
    "version_ends_at" timestamp(3) with time zone,
    "version_result_post_id" integer,
    "version_published_at" timestamp(3) with time zone,
    "version_min_level" numeric DEFAULT 0,
    "version_single_language" boolean DEFAULT false,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "version_deleted_at" timestamp(3) with time zone,
    "version__status" "enum__polls_v_version_status" DEFAULT 'draft',
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "snapshot" boolean,
    "published_locale" "enum__polls_v_published_locale",
    "latest" boolean,
    "autosave" boolean
  );

  CREATE TABLE "_polls_v_locales" (
    "version_title" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" integer NOT NULL
  );

  CREATE TABLE "poll_votes" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "poll_id" integer NOT NULL,
    "user_id" integer NOT NULL,
    "option_id" varchar NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "fan_questions" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "moderation_reasons" jsonb,
    "moderation_priority" numeric DEFAULT 3,
    "moderation_fingerprint" varchar,
    "moderation_approved_at" timestamp(3) with time zone,
    "author_id" integer NOT NULL,
    "request_id" varchar NOT NULL,
    "body" varchar NOT NULL,
    "language" "enum_fan_questions_language" NOT NULL,
    "status" "enum_fan_questions_status" DEFAULT 'pending' NOT NULL,
    "likes_count" numeric DEFAULT 0,
    "deleted_at" timestamp(3) with time zone,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "question_likes" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "question_id" integer NOT NULL,
    "user_id" integer NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "question_follows" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "question_id" integer NOT NULL,
    "user_id" integer NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "question_bookmarks" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "question_id" integer NOT NULL,
    "user_id" integer NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "question_answers" (
    "id" serial PRIMARY KEY NOT NULL,
    "demo" boolean DEFAULT false,
    "question_id" integer,
    "post_id" integer,
    "video_id" integer,
    "answered_by_id" integer,
    "published_at" timestamp(3) with time zone,
    "min_level" numeric DEFAULT 0,
    "single_language" boolean DEFAULT false,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "deleted_at" timestamp(3) with time zone,
    "_status" "enum_question_answers_status" DEFAULT 'draft'
  );

  CREATE TABLE "question_answers_locales" (
    "body" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" integer NOT NULL
  );

  CREATE TABLE "_question_answers_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "parent_id" integer,
    "version_demo" boolean DEFAULT false,
    "version_question_id" integer,
    "version_post_id" integer,
    "version_video_id" integer,
    "version_answered_by_id" integer,
    "version_published_at" timestamp(3) with time zone,
    "version_min_level" numeric DEFAULT 0,
    "version_single_language" boolean DEFAULT false,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "version_deleted_at" timestamp(3) with time zone,
    "version__status" "enum__question_answers_v_version_status" DEFAULT 'draft',
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "snapshot" boolean,
    "published_locale" "enum__question_answers_v_published_locale",
    "latest" boolean,
    "autosave" boolean
  );

  CREATE TABLE "_question_answers_v_locales" (
    "version_body" varchar,
    "id" serial PRIMARY KEY NOT NULL,
    "_locale" "_locales" NOT NULL,
    "_parent_id" integer NOT NULL
  );

  ALTER TABLE "posts" ADD COLUMN "series" "enum_posts_series";
  ALTER TABLE "posts" ADD COLUMN "format" "enum_posts_format";
  ALTER TABLE "_posts_v" ADD COLUMN "version_series" "enum__posts_v_version_series";
  ALTER TABLE "_posts_v" ADD COLUMN "version_format" "enum__posts_v_version_format";
  ALTER TABLE "pages" ADD COLUMN "home_presentation" "enum_pages_home_presentation";
  ALTER TABLE "_pages_v" ADD COLUMN "version_home_presentation" "enum__pages_v_version_home_presentation";
  ALTER TABLE "fan_uploads" ADD COLUMN "editor_pick" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "chat_messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "polls_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "poll_votes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fan_questions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "question_likes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "question_follows_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "question_bookmarks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "question_answers_id" integer;
  ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_reply_to_id_chat_messages_id_fk" FOREIGN KEY ("reply_to_id") REFERENCES "public"."chat_messages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "polls_options" ADD CONSTRAINT "polls_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "polls_options_locales" ADD CONSTRAINT "polls_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."polls_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "polls" ADD CONSTRAINT "polls_result_post_id_posts_id_fk" FOREIGN KEY ("result_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "polls_locales" ADD CONSTRAINT "polls_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_polls_v_version_options" ADD CONSTRAINT "_polls_v_version_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_polls_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_polls_v_version_options_locales" ADD CONSTRAINT "_polls_v_version_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_polls_v_version_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_polls_v" ADD CONSTRAINT "_polls_v_parent_id_polls_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."polls"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_polls_v" ADD CONSTRAINT "_polls_v_version_result_post_id_posts_id_fk" FOREIGN KEY ("version_result_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_polls_v_locales" ADD CONSTRAINT "_polls_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_polls_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_poll_id_polls_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_questions" ADD CONSTRAINT "fan_questions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_likes" ADD CONSTRAINT "question_likes_question_id_fan_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."fan_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_likes" ADD CONSTRAINT "question_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_follows" ADD CONSTRAINT "question_follows_question_id_fan_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."fan_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_follows" ADD CONSTRAINT "question_follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_bookmarks" ADD CONSTRAINT "question_bookmarks_question_id_fan_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."fan_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_bookmarks" ADD CONSTRAINT "question_bookmarks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_answers" ADD CONSTRAINT "question_answers_question_id_fan_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."fan_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_answers" ADD CONSTRAINT "question_answers_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_answers" ADD CONSTRAINT "question_answers_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_answers" ADD CONSTRAINT "question_answers_answered_by_id_users_id_fk" FOREIGN KEY ("answered_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "question_answers_locales" ADD CONSTRAINT "question_answers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."question_answers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_question_answers_v" ADD CONSTRAINT "_question_answers_v_parent_id_question_answers_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."question_answers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_question_answers_v" ADD CONSTRAINT "_question_answers_v_version_question_id_fan_questions_id_fk" FOREIGN KEY ("version_question_id") REFERENCES "public"."fan_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_question_answers_v" ADD CONSTRAINT "_question_answers_v_version_post_id_posts_id_fk" FOREIGN KEY ("version_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_question_answers_v" ADD CONSTRAINT "_question_answers_v_version_video_id_videos_id_fk" FOREIGN KEY ("version_video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_question_answers_v" ADD CONSTRAINT "_question_answers_v_version_answered_by_id_users_id_fk" FOREIGN KEY ("version_answered_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_question_answers_v_locales" ADD CONSTRAINT "_question_answers_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_question_answers_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "chat_messages_demo_idx" ON "chat_messages" USING btree ("demo");
  CREATE INDEX "chat_messages_moderation_priority_idx" ON "chat_messages" USING btree ("moderation_priority");
  CREATE INDEX "chat_messages_moderation_fingerprint_idx" ON "chat_messages" USING btree ("moderation_fingerprint");
  CREATE INDEX "chat_messages_moderation_approved_at_idx" ON "chat_messages" USING btree ("moderation_approved_at");
  CREATE INDEX "chat_messages_author_idx" ON "chat_messages" USING btree ("author_id");
  CREATE INDEX "chat_messages_language_idx" ON "chat_messages" USING btree ("language");
  CREATE INDEX "chat_messages_reply_to_idx" ON "chat_messages" USING btree ("reply_to_id");
  CREATE INDEX "chat_messages_client_key_idx" ON "chat_messages" USING btree ("client_key");
  CREATE INDEX "chat_messages_is_official_idx" ON "chat_messages" USING btree ("is_official");
  CREATE INDEX "chat_messages_status_idx" ON "chat_messages" USING btree ("status");
  CREATE INDEX "chat_messages_deleted_at_idx" ON "chat_messages" USING btree ("deleted_at");
  CREATE INDEX "chat_messages_updated_at_idx" ON "chat_messages" USING btree ("updated_at");
  CREATE INDEX "chat_messages_created_at_idx" ON "chat_messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "author_clientKey_idx" ON "chat_messages" USING btree ("author_id","client_key");
  CREATE INDEX "author_createdAt_idx" ON "chat_messages" USING btree ("author_id","created_at");
  CREATE INDEX "status_deletedAt_createdAt_idx" ON "chat_messages" USING btree ("status","deleted_at","created_at");
  CREATE INDEX "polls_options_order_idx" ON "polls_options" USING btree ("_order");
  CREATE INDEX "polls_options_parent_id_idx" ON "polls_options" USING btree ("_parent_id");
  CREATE INDEX "polls_options_label_idx" ON "polls_options_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "polls_options_locales_locale_parent_id_unique" ON "polls_options_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "polls_options_locales_parent_id_idx" ON "polls_options_locales" USING btree ("_parent_id");
  CREATE INDEX "polls_demo_idx" ON "polls" USING btree ("demo");
  CREATE INDEX "polls_ends_at_idx" ON "polls" USING btree ("ends_at");
  CREATE INDEX "polls_result_post_idx" ON "polls" USING btree ("result_post_id");
  CREATE INDEX "polls_published_at_idx" ON "polls" USING btree ("published_at");
  CREATE INDEX "polls_min_level_idx" ON "polls" USING btree ("min_level");
  CREATE INDEX "polls_single_language_idx" ON "polls" USING btree ("single_language");
  CREATE INDEX "polls_updated_at_idx" ON "polls" USING btree ("updated_at");
  CREATE INDEX "polls_created_at_idx" ON "polls" USING btree ("created_at");
  CREATE INDEX "polls_deleted_at_idx" ON "polls" USING btree ("deleted_at");
  CREATE INDEX "polls__status_idx" ON "polls" USING btree ("_status");
  CREATE INDEX "polls_title_idx" ON "polls_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "polls_locales_locale_parent_id_unique" ON "polls_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "polls_locales_parent_id_idx" ON "polls_locales" USING btree ("_parent_id");
  CREATE INDEX "_polls_v_version_options_order_idx" ON "_polls_v_version_options" USING btree ("_order");
  CREATE INDEX "_polls_v_version_options_parent_id_idx" ON "_polls_v_version_options" USING btree ("_parent_id");
  CREATE INDEX "_polls_v_version_options_label_idx" ON "_polls_v_version_options_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "_polls_v_version_options_locales_locale_parent_id_unique" ON "_polls_v_version_options_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_polls_v_version_options_locales_parent_id_idx" ON "_polls_v_version_options_locales" USING btree ("_parent_id");
  CREATE INDEX "_polls_v_parent_idx" ON "_polls_v" USING btree ("parent_id");
  CREATE INDEX "_polls_v_version_version_demo_idx" ON "_polls_v" USING btree ("version_demo");
  CREATE INDEX "_polls_v_version_version_ends_at_idx" ON "_polls_v" USING btree ("version_ends_at");
  CREATE INDEX "_polls_v_version_version_result_post_idx" ON "_polls_v" USING btree ("version_result_post_id");
  CREATE INDEX "_polls_v_version_version_published_at_idx" ON "_polls_v" USING btree ("version_published_at");
  CREATE INDEX "_polls_v_version_version_min_level_idx" ON "_polls_v" USING btree ("version_min_level");
  CREATE INDEX "_polls_v_version_version_single_language_idx" ON "_polls_v" USING btree ("version_single_language");
  CREATE INDEX "_polls_v_version_version_updated_at_idx" ON "_polls_v" USING btree ("version_updated_at");
  CREATE INDEX "_polls_v_version_version_created_at_idx" ON "_polls_v" USING btree ("version_created_at");
  CREATE INDEX "_polls_v_version_version_deleted_at_idx" ON "_polls_v" USING btree ("version_deleted_at");
  CREATE INDEX "_polls_v_version_version__status_idx" ON "_polls_v" USING btree ("version__status");
  CREATE INDEX "_polls_v_created_at_idx" ON "_polls_v" USING btree ("created_at");
  CREATE INDEX "_polls_v_updated_at_idx" ON "_polls_v" USING btree ("updated_at");
  CREATE INDEX "_polls_v_snapshot_idx" ON "_polls_v" USING btree ("snapshot");
  CREATE INDEX "_polls_v_published_locale_idx" ON "_polls_v" USING btree ("published_locale");
  CREATE INDEX "_polls_v_latest_idx" ON "_polls_v" USING btree ("latest");
  CREATE INDEX "_polls_v_autosave_idx" ON "_polls_v" USING btree ("autosave");
  CREATE INDEX "_polls_v_version_version_title_idx" ON "_polls_v_locales" USING btree ("version_title","_locale");
  CREATE UNIQUE INDEX "_polls_v_locales_locale_parent_id_unique" ON "_polls_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_polls_v_locales_parent_id_idx" ON "_polls_v_locales" USING btree ("_parent_id");
  CREATE INDEX "poll_votes_demo_idx" ON "poll_votes" USING btree ("demo");
  CREATE INDEX "poll_votes_poll_idx" ON "poll_votes" USING btree ("poll_id");
  CREATE INDEX "poll_votes_user_idx" ON "poll_votes" USING btree ("user_id");
  CREATE INDEX "poll_votes_option_id_idx" ON "poll_votes" USING btree ("option_id");
  CREATE INDEX "poll_votes_updated_at_idx" ON "poll_votes" USING btree ("updated_at");
  CREATE INDEX "poll_votes_created_at_idx" ON "poll_votes" USING btree ("created_at");
  CREATE UNIQUE INDEX "poll_user_idx" ON "poll_votes" USING btree ("poll_id","user_id");
  CREATE INDEX "poll_optionId_idx" ON "poll_votes" USING btree ("poll_id","option_id");
  CREATE INDEX "fan_questions_demo_idx" ON "fan_questions" USING btree ("demo");
  CREATE INDEX "fan_questions_moderation_priority_idx" ON "fan_questions" USING btree ("moderation_priority");
  CREATE INDEX "fan_questions_moderation_fingerprint_idx" ON "fan_questions" USING btree ("moderation_fingerprint");
  CREATE INDEX "fan_questions_moderation_approved_at_idx" ON "fan_questions" USING btree ("moderation_approved_at");
  CREATE INDEX "fan_questions_author_idx" ON "fan_questions" USING btree ("author_id");
  CREATE INDEX "fan_questions_request_id_idx" ON "fan_questions" USING btree ("request_id");
  CREATE INDEX "fan_questions_language_idx" ON "fan_questions" USING btree ("language");
  CREATE INDEX "fan_questions_status_idx" ON "fan_questions" USING btree ("status");
  CREATE INDEX "fan_questions_likes_count_idx" ON "fan_questions" USING btree ("likes_count");
  CREATE INDEX "fan_questions_deleted_at_idx" ON "fan_questions" USING btree ("deleted_at");
  CREATE INDEX "fan_questions_updated_at_idx" ON "fan_questions" USING btree ("updated_at");
  CREATE INDEX "fan_questions_created_at_idx" ON "fan_questions" USING btree ("created_at");
  CREATE UNIQUE INDEX "author_requestId_idx" ON "fan_questions" USING btree ("author_id","request_id");
  CREATE INDEX "author_createdAt_1_idx" ON "fan_questions" USING btree ("author_id","created_at");
  CREATE INDEX "status_likesCount_createdAt_idx" ON "fan_questions" USING btree ("status","likes_count","created_at");
  CREATE INDEX "question_likes_demo_idx" ON "question_likes" USING btree ("demo");
  CREATE INDEX "question_likes_question_idx" ON "question_likes" USING btree ("question_id");
  CREATE INDEX "question_likes_user_idx" ON "question_likes" USING btree ("user_id");
  CREATE INDEX "question_likes_updated_at_idx" ON "question_likes" USING btree ("updated_at");
  CREATE INDEX "question_likes_created_at_idx" ON "question_likes" USING btree ("created_at");
  CREATE UNIQUE INDEX "question_user_idx" ON "question_likes" USING btree ("question_id","user_id");
  CREATE INDEX "question_follows_demo_idx" ON "question_follows" USING btree ("demo");
  CREATE INDEX "question_follows_question_idx" ON "question_follows" USING btree ("question_id");
  CREATE INDEX "question_follows_user_idx" ON "question_follows" USING btree ("user_id");
  CREATE INDEX "question_follows_updated_at_idx" ON "question_follows" USING btree ("updated_at");
  CREATE INDEX "question_follows_created_at_idx" ON "question_follows" USING btree ("created_at");
  CREATE UNIQUE INDEX "question_user_1_idx" ON "question_follows" USING btree ("question_id","user_id");
  CREATE INDEX "question_bookmarks_demo_idx" ON "question_bookmarks" USING btree ("demo");
  CREATE INDEX "question_bookmarks_question_idx" ON "question_bookmarks" USING btree ("question_id");
  CREATE INDEX "question_bookmarks_user_idx" ON "question_bookmarks" USING btree ("user_id");
  CREATE INDEX "question_bookmarks_updated_at_idx" ON "question_bookmarks" USING btree ("updated_at");
  CREATE INDEX "question_bookmarks_created_at_idx" ON "question_bookmarks" USING btree ("created_at");
  CREATE UNIQUE INDEX "question_user_2_idx" ON "question_bookmarks" USING btree ("question_id","user_id");
  CREATE INDEX "question_answers_demo_idx" ON "question_answers" USING btree ("demo");
  CREATE UNIQUE INDEX "question_answers_question_idx" ON "question_answers" USING btree ("question_id");
  CREATE INDEX "question_answers_post_idx" ON "question_answers" USING btree ("post_id");
  CREATE INDEX "question_answers_video_idx" ON "question_answers" USING btree ("video_id");
  CREATE INDEX "question_answers_answered_by_idx" ON "question_answers" USING btree ("answered_by_id");
  CREATE INDEX "question_answers_published_at_idx" ON "question_answers" USING btree ("published_at");
  CREATE INDEX "question_answers_min_level_idx" ON "question_answers" USING btree ("min_level");
  CREATE INDEX "question_answers_single_language_idx" ON "question_answers" USING btree ("single_language");
  CREATE INDEX "question_answers_updated_at_idx" ON "question_answers" USING btree ("updated_at");
  CREATE INDEX "question_answers_created_at_idx" ON "question_answers" USING btree ("created_at");
  CREATE INDEX "question_answers_deleted_at_idx" ON "question_answers" USING btree ("deleted_at");
  CREATE INDEX "question_answers__status_idx" ON "question_answers" USING btree ("_status");
  CREATE UNIQUE INDEX "question_answers_locales_locale_parent_id_unique" ON "question_answers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "question_answers_locales_parent_id_idx" ON "question_answers_locales" USING btree ("_parent_id");
  CREATE INDEX "_question_answers_v_parent_idx" ON "_question_answers_v" USING btree ("parent_id");
  CREATE INDEX "_question_answers_v_version_version_demo_idx" ON "_question_answers_v" USING btree ("version_demo");
  CREATE INDEX "_question_answers_v_version_version_question_idx" ON "_question_answers_v" USING btree ("version_question_id");
  CREATE INDEX "_question_answers_v_version_version_post_idx" ON "_question_answers_v" USING btree ("version_post_id");
  CREATE INDEX "_question_answers_v_version_version_video_idx" ON "_question_answers_v" USING btree ("version_video_id");
  CREATE INDEX "_question_answers_v_version_version_answered_by_idx" ON "_question_answers_v" USING btree ("version_answered_by_id");
  CREATE INDEX "_question_answers_v_version_version_published_at_idx" ON "_question_answers_v" USING btree ("version_published_at");
  CREATE INDEX "_question_answers_v_version_version_min_level_idx" ON "_question_answers_v" USING btree ("version_min_level");
  CREATE INDEX "_question_answers_v_version_version_single_language_idx" ON "_question_answers_v" USING btree ("version_single_language");
  CREATE INDEX "_question_answers_v_version_version_updated_at_idx" ON "_question_answers_v" USING btree ("version_updated_at");
  CREATE INDEX "_question_answers_v_version_version_created_at_idx" ON "_question_answers_v" USING btree ("version_created_at");
  CREATE INDEX "_question_answers_v_version_version_deleted_at_idx" ON "_question_answers_v" USING btree ("version_deleted_at");
  CREATE INDEX "_question_answers_v_version_version__status_idx" ON "_question_answers_v" USING btree ("version__status");
  CREATE INDEX "_question_answers_v_created_at_idx" ON "_question_answers_v" USING btree ("created_at");
  CREATE INDEX "_question_answers_v_updated_at_idx" ON "_question_answers_v" USING btree ("updated_at");
  CREATE INDEX "_question_answers_v_snapshot_idx" ON "_question_answers_v" USING btree ("snapshot");
  CREATE INDEX "_question_answers_v_published_locale_idx" ON "_question_answers_v" USING btree ("published_locale");
  CREATE INDEX "_question_answers_v_latest_idx" ON "_question_answers_v" USING btree ("latest");
  CREATE INDEX "_question_answers_v_autosave_idx" ON "_question_answers_v" USING btree ("autosave");
  CREATE UNIQUE INDEX "_question_answers_v_locales_locale_parent_id_unique" ON "_question_answers_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_question_answers_v_locales_parent_id_idx" ON "_question_answers_v_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_chat_messages_fk" FOREIGN KEY ("chat_messages_id") REFERENCES "public"."chat_messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_polls_fk" FOREIGN KEY ("polls_id") REFERENCES "public"."polls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_poll_votes_fk" FOREIGN KEY ("poll_votes_id") REFERENCES "public"."poll_votes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fan_questions_fk" FOREIGN KEY ("fan_questions_id") REFERENCES "public"."fan_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_question_likes_fk" FOREIGN KEY ("question_likes_id") REFERENCES "public"."question_likes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_question_follows_fk" FOREIGN KEY ("question_follows_id") REFERENCES "public"."question_follows"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_question_bookmarks_fk" FOREIGN KEY ("question_bookmarks_id") REFERENCES "public"."question_bookmarks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_question_answers_fk" FOREIGN KEY ("question_answers_id") REFERENCES "public"."question_answers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "posts_series_idx" ON "posts" USING btree ("series");
  CREATE INDEX "posts_format_idx" ON "posts" USING btree ("format");
  CREATE INDEX "_posts_v_version_version_series_idx" ON "_posts_v" USING btree ("version_series");
  CREATE INDEX "_posts_v_version_version_format_idx" ON "_posts_v" USING btree ("version_format");
  CREATE INDEX "pages_home_presentation_idx" ON "pages" USING btree ("home_presentation");
  CREATE INDEX "_pages_v_version_version_home_presentation_idx" ON "_pages_v" USING btree ("version_home_presentation");
  CREATE INDEX "fan_uploads_editor_pick_idx" ON "fan_uploads" USING btree ("editor_pick");
  CREATE INDEX "payload_locked_documents_rels_chat_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("chat_messages_id");
  CREATE INDEX "payload_locked_documents_rels_polls_id_idx" ON "payload_locked_documents_rels" USING btree ("polls_id");
  CREATE INDEX "payload_locked_documents_rels_poll_votes_id_idx" ON "payload_locked_documents_rels" USING btree ("poll_votes_id");
  CREATE INDEX "payload_locked_documents_rels_fan_questions_id_idx" ON "payload_locked_documents_rels" USING btree ("fan_questions_id");
  CREATE INDEX "payload_locked_documents_rels_question_likes_id_idx" ON "payload_locked_documents_rels" USING btree ("question_likes_id");
  CREATE INDEX "payload_locked_documents_rels_question_follows_id_idx" ON "payload_locked_documents_rels" USING btree ("question_follows_id");
  CREATE INDEX "payload_locked_documents_rels_question_bookmarks_id_idx" ON "payload_locked_documents_rels" USING btree ("question_bookmarks_id");
  CREATE INDEX "payload_locked_documents_rels_question_answers_id_idx" ON "payload_locked_documents_rels" USING btree ("question_answers_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "chat_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "polls_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "polls_options_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "polls" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "polls_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_polls_v_version_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_polls_v_version_options_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_polls_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_polls_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "poll_votes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fan_questions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_likes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_follows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_bookmarks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_answers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_answers_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_question_answers_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_question_answers_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_chat_messages_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_polls_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_poll_votes_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_fan_questions_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_question_likes_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_question_follows_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_question_bookmarks_fk";

  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_question_answers_fk";

  DROP TABLE "chat_messages" CASCADE;
  DROP TABLE "polls_options" CASCADE;
  DROP TABLE "polls_options_locales" CASCADE;
  DROP TABLE "polls" CASCADE;
  DROP TABLE "polls_locales" CASCADE;
  DROP TABLE "_polls_v_version_options" CASCADE;
  DROP TABLE "_polls_v_version_options_locales" CASCADE;
  DROP TABLE "_polls_v" CASCADE;
  DROP TABLE "_polls_v_locales" CASCADE;
  DROP TABLE "poll_votes" CASCADE;
  DROP TABLE "fan_questions" CASCADE;
  DROP TABLE "question_likes" CASCADE;
  DROP TABLE "question_follows" CASCADE;
  DROP TABLE "question_bookmarks" CASCADE;
  DROP TABLE "question_answers" CASCADE;
  DROP TABLE "question_answers_locales" CASCADE;
  DROP TABLE "_question_answers_v" CASCADE;
  DROP TABLE "_question_answers_v_locales" CASCADE;
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_reports_target_collection";
  CREATE TYPE "public"."enum_reports_target_collection" AS ENUM('users', 'news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "reports" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_reports_target_collection" USING "target_collection"::"public"."enum_reports_target_collection";
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_moderation_actions_target_collection";
  CREATE TYPE "public"."enum_moderation_actions_target_collection" AS ENUM('users', 'news', 'galleryItems', 'threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  ALTER TABLE "moderation_actions" ALTER COLUMN "target_collection" SET DATA TYPE "public"."enum_moderation_actions_target_collection" USING "target_collection"::"public"."enum_moderation_actions_target_collection";
  ALTER TABLE "site_settings_feature_overrides" ALTER COLUMN "feature" SET DATA TYPE text;
  DROP TYPE "public"."enum_site_settings_feature_overrides_feature";
  CREATE TYPE "public"."enum_site_settings_feature_overrides_feature" AS ENUM('music', 'watch', 'fans', 'events', 'account', 'shop', 'forum', 'fanUploads', 'vip', 'adsPage', 'contests', 'courses', 'blog', 'giftSubscriptions', 'realtime', 'demoTour', 'authVk');
  ALTER TABLE "site_settings_feature_overrides" ALTER COLUMN "feature" SET DATA TYPE "public"."enum_site_settings_feature_overrides_feature" USING "feature"::"public"."enum_site_settings_feature_overrides_feature";
  DROP INDEX "posts_series_idx";
  DROP INDEX "posts_format_idx";
  DROP INDEX "_posts_v_version_version_series_idx";
  DROP INDEX "_posts_v_version_version_format_idx";
  DROP INDEX "pages_home_presentation_idx";
  DROP INDEX "_pages_v_version_version_home_presentation_idx";
  DROP INDEX "fan_uploads_editor_pick_idx";
  DROP INDEX "payload_locked_documents_rels_chat_messages_id_idx";
  DROP INDEX "payload_locked_documents_rels_polls_id_idx";
  DROP INDEX "payload_locked_documents_rels_poll_votes_id_idx";
  DROP INDEX "payload_locked_documents_rels_fan_questions_id_idx";
  DROP INDEX "payload_locked_documents_rels_question_likes_id_idx";
  DROP INDEX "payload_locked_documents_rels_question_follows_id_idx";
  DROP INDEX "payload_locked_documents_rels_question_bookmarks_id_idx";
  DROP INDEX "payload_locked_documents_rels_question_answers_id_idx";
  ALTER TABLE "posts" DROP COLUMN "series";
  ALTER TABLE "posts" DROP COLUMN "format";
  ALTER TABLE "_posts_v" DROP COLUMN "version_series";
  ALTER TABLE "_posts_v" DROP COLUMN "version_format";
  ALTER TABLE "pages" DROP COLUMN "home_presentation";
  ALTER TABLE "_pages_v" DROP COLUMN "version_home_presentation";
  ALTER TABLE "fan_uploads" DROP COLUMN "editor_pick";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "chat_messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "polls_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "poll_votes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fan_questions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "question_likes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "question_follows_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "question_bookmarks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "question_answers_id";
  DROP TYPE "public"."enum_posts_series";
  DROP TYPE "public"."enum_posts_format";
  DROP TYPE "public"."enum__posts_v_version_series";
  DROP TYPE "public"."enum__posts_v_version_format";
  DROP TYPE "public"."enum_pages_home_presentation";
  DROP TYPE "public"."enum__pages_v_version_home_presentation";
  DROP TYPE "public"."enum_chat_messages_language";
  DROP TYPE "public"."enum_chat_messages_status";
  DROP TYPE "public"."enum_polls_status";
  DROP TYPE "public"."enum__polls_v_version_status";
  DROP TYPE "public"."enum__polls_v_published_locale";
  DROP TYPE "public"."enum_fan_questions_language";
  DROP TYPE "public"."enum_fan_questions_status";
  DROP TYPE "public"."enum_question_answers_status";
  DROP TYPE "public"."enum__question_answers_v_version_status";
  DROP TYPE "public"."enum__question_answers_v_published_locale";`);
}
