import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_social_accounts_provider" AS ENUM('telegram', 'google', 'vk');
  CREATE TYPE "public"."enum_albums_links_platform" AS ENUM('spotify', 'appleMusic', 'youtubeMusic', 'vk', 'yandexMusic', 'other');
  CREATE TYPE "public"."enum_albums_type" AS ENUM('album', 'single', 'ep', 'live');
  CREATE TYPE "public"."enum_albums_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__albums_v_version_links_platform" AS ENUM('spotify', 'appleMusic', 'youtubeMusic', 'vk', 'yandexMusic', 'other');
  CREATE TYPE "public"."enum__albums_v_version_type" AS ENUM('album', 'single', 'ep', 'live');
  CREATE TYPE "public"."enum__albums_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__albums_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_tracks_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__tracks_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__tracks_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_videos_provider" AS ENUM('youtube', 'vk', 'file');
  CREATE TYPE "public"."enum_videos_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__videos_v_version_provider" AS ENUM('youtube', 'vk', 'file');
  CREATE TYPE "public"."enum__videos_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__videos_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_gallery_albums_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__gallery_albums_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__gallery_albums_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_gallery_items_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__gallery_items_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__gallery_items_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."events_business_status" AS ENUM('scheduled', 'postponed', 'canceled', 'completed');
  CREATE TYPE "public"."enum_events_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."_events_v_version_business_status" AS ENUM('scheduled', 'postponed', 'canceled', 'completed');
  CREATE TYPE "public"."enum__events_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__events_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_event_attendance_type" AS ENUM('going', 'attended');
  CREATE TYPE "public"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__posts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__posts_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_post_categories_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__post_categories_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__post_categories_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_news_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__news_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__news_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."pages_business_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_available_locales" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."_pages_v_version_business_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_faqs_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faqs_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faqs_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_redirects_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_reels_platform" AS ENUM('instagram', 'tiktok', 'youtube', 'vk');
  CREATE TYPE "public"."enum_reels_kind" AS ENUM('reel', 'story', 'clip');
  CREATE TYPE "public"."enum_reels_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__reels_v_version_platform" AS ENUM('instagram', 'tiktok', 'youtube', 'vk');
  CREATE TYPE "public"."enum__reels_v_version_kind" AS ENUM('reel', 'story', 'clip');
  CREATE TYPE "public"."enum__reels_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__reels_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_courses_tariffs_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_courses_tariffs_installment_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_courses_tariffs_style" AS ENUM('paper', 'peach', 'olive');
  CREATE TYPE "public"."enum_courses_tariffs_status" AS ENUM('available', 'soldOut');
  CREATE TYPE "public"."enum_courses_annotations_anchor" AS ENUM('topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'center');
  CREATE TYPE "public"."courses_business_status" AS ENUM('available', 'soldOut', 'comingSoon');
  CREATE TYPE "public"."enum_courses_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__courses_v_version_tariffs_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum__courses_v_version_tariffs_installment_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum__courses_v_version_tariffs_style" AS ENUM('paper', 'peach', 'olive');
  CREATE TYPE "public"."enum__courses_v_version_tariffs_status" AS ENUM('available', 'soldOut');
  CREATE TYPE "public"."enum__courses_v_version_annotations_anchor" AS ENUM('topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'center');
  CREATE TYPE "public"."_courses_v_version_business_status" AS ENUM('available', 'soldOut', 'comingSoon');
  CREATE TYPE "public"."enum__courses_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__courses_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_course_waitlist_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_course_enrollments_source" AS ENUM('external', 'native', 'manual');
  CREATE TYPE "public"."enum_plans_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_plans_prices_interval" AS ENUM('month', 'year');
  CREATE TYPE "public"."enum_subscriptions_status" AS ENUM('pending', 'active', 'pastDue', 'canceled', 'expired');
  CREATE TYPE "public"."enum_subscriptions_provider" AS ENUM('fake', 'yookassa', 'stripe');
  CREATE TYPE "public"."enum_subscriptions_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_payments_provider" AS ENUM('fake', 'yookassa', 'stripe');
  CREATE TYPE "public"."enum_payments_status" AS ENUM('pending', 'succeeded', 'failed', 'canceled', 'refunded');
  CREATE TYPE "public"."enum_payments_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_promo_codes_type" AS ENUM('percent', 'amount');
  CREATE TYPE "public"."enum_promo_codes_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_webhook_events_provider" AS ENUM('fake', 'yookassa', 'stripe');
  CREATE TYPE "public"."enum_webhook_events_status" AS ENUM('pending', 'processing', 'processed', 'failed');
  CREATE TYPE "public"."enum_product_categories_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__product_categories_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__product_categories_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_products_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_version_prices_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum__products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_carts_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_orders_status" AS ENUM('pending', 'paid', 'packing', 'shipped', 'completed', 'canceled', 'refunded');
  CREATE TYPE "public"."enum_orders_currency" AS ENUM('RUB', 'UAH', 'EUR');
  CREATE TYPE "public"."enum_orders_shipping_method" AS ENUM('pickup', 'post', 'courier');
  CREATE TYPE "public"."enum_ad_requests_status" AS ENUM('new', 'reviewing', 'accepted', 'declined', 'closed');
  CREATE TYPE "public"."enum_page_views_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_forum_categories_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__forum_categories_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__forum_categories_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_threads_language" AS ENUM('ru', 'uk', 'other');
  CREATE TYPE "public"."enum_threads_linked_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_posts_forum_status" AS ENUM('visible', 'pending', 'hidden');
  CREATE TYPE "public"."enum_reactions_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_reactions_type" AS ENUM('fire', 'heart', 'tears', 'laugh', 'clap');
  CREATE TYPE "public"."enum_favorites_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_fan_uploads_kind" AS ENUM('image', 'video', 'text');
  CREATE TYPE "public"."enum_fan_uploads_source" AS ENUM('upload', 'fanCam');
  CREATE TYPE "public"."enum_fan_uploads_language" AS ENUM('ru', 'uk', 'other');
  CREATE TYPE "public"."enum_fan_uploads_status" AS ENUM('pending', 'approved', 'rejected');
  CREATE TYPE "public"."contests_business_status" AS ENUM('upcoming', 'active', 'voting', 'finished', 'canceled');
  CREATE TYPE "public"."enum_contests_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."_contests_v_version_business_status" AS ENUM('upcoming', 'active', 'voting', 'finished', 'canceled');
  CREATE TYPE "public"."enum__contests_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__contests_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_badges_rarity" AS ENUM('common', 'rare', 'epic', 'legendary');
  CREATE TYPE "public"."enum_xp_events_type" AS ENUM('registration', 'reaction', 'forumPost', 'fanUpload', 'attendance', 'manual');
  CREATE TYPE "public"."enum_xp_events_subject_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_reports_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_reports_reason" AS ENUM('spam', 'harassment', 'hate', 'sexual', 'copyright', 'other');
  CREATE TYPE "public"."enum_reports_status" AS ENUM('pending', 'reviewing', 'resolved', 'dismissed');
  CREATE TYPE "public"."enum_reports_priority" AS ENUM('low', 'normal', 'high', 'urgent');
  CREATE TYPE "public"."enum_moderation_actions_target_collection" AS ENUM('threads', 'posts_forum', 'fanUploads', 'tracks', 'videos', 'posts', 'events', 'products');
  CREATE TYPE "public"."enum_moderation_actions_action" AS ENUM('warn', 'mute', 'ban', 'shadowBan', 'hide', 'restore', 'unban');
  CREATE TYPE "public"."enum_appeals_status" AS ENUM('pending', 'approved', 'rejected');
  CREATE TYPE "public"."enum_word_filters_locale" AS ENUM('ru', 'uk', 'any');
  CREATE TYPE "public"."enum_word_filters_kind" AS ENUM('word', 'phrase', 'regex');
  CREATE TYPE "public"."enum_word_filters_severity" AS ENUM('review', 'block');
  CREATE TYPE "public"."enum_word_filters_category" AS ENUM('spam', 'harassment', 'hate', 'sexual', 'copyright', 'other');
  CREATE TYPE "public"."enum_notification_prefs_channel" AS ENUM('inApp', 'email', 'telegram');
  CREATE TYPE "public"."enum_notification_prefs_type" AS ENUM('reply', 'mention', 'reaction', 'release', 'event', 'course', 'subscription', 'order', 'badge', 'moderation', 'announcement');
  CREATE TYPE "public"."enum_notifications_type" AS ENUM('reply', 'mention', 'reaction', 'release', 'event', 'course', 'subscription', 'order', 'badge', 'moderation', 'announcement');
  CREATE TYPE "public"."enum_notification_deliveries_channel" AS ENUM('inApp', 'email', 'telegram');
  CREATE TYPE "public"."enum_notification_deliveries_status" AS ENUM('pending', 'sent', 'failed', 'skipped');
  CREATE TYPE "public"."enum_announcements_channels" AS ENUM('inApp', 'email', 'telegram');
  CREATE TYPE "public"."enum_announcements_audience" AS ENUM('all', 'fans', 'vip', 'staff');
  CREATE TYPE "public"."enum_announcements_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__announcements_v_version_channels" AS ENUM('inApp', 'email', 'telegram');
  CREATE TYPE "public"."enum__announcements_v_version_audience" AS ENUM('all', 'fans', 'vip', 'staff');
  CREATE TYPE "public"."enum__announcements_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__announcements_v_published_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_site_settings_feature_overrides_feature" AS ENUM('music', 'watch', 'fans', 'events', 'account', 'shop', 'forum', 'fanUploads', 'vip', 'adsPage', 'contests', 'courses', 'blog', 'giftSubscriptions', 'realtime', 'demoTour');
  ALTER TYPE "public"."enum_users_currency" ADD VALUE 'EUR';
  CREATE TABLE "social_accounts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"provider" "enum_social_accounts_provider" NOT NULL,
  	"provider_id" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "private_media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"blurhash" varchar,
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "private_media_locales" (
  	"alt" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "albums_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"platform" "enum_albums_links_platform",
  	"url" varchar
  );
  
  CREATE TABLE "albums" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_albums_type" DEFAULT 'album',
  	"release_date" timestamp(3) with time zone,
  	"cover_id" integer,
  	"is_published" boolean DEFAULT false,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_albums_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "albums_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_albums_v_version_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"platform" "enum__albums_v_version_links_platform",
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_albums_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_type" "enum__albums_v_version_type" DEFAULT 'album',
  	"version_release_date" timestamp(3) with time zone,
  	"version_cover_id" integer,
  	"version_is_published" boolean DEFAULT false,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__albums_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__albums_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_albums_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "tracks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"album_id" integer,
  	"duration" numeric,
  	"audio_id" integer,
  	"min_level" numeric DEFAULT 0,
  	"is_explicit" boolean DEFAULT false,
  	"play_count" numeric DEFAULT 0,
  	"position" numeric DEFAULT 0,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_tracks_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "tracks_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"lyrics" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_tracks_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_album_id" integer,
  	"version_duration" numeric,
  	"version_audio_id" integer,
  	"version_min_level" numeric DEFAULT 0,
  	"version_is_explicit" boolean DEFAULT false,
  	"version_play_count" numeric DEFAULT 0,
  	"version_position" numeric DEFAULT 0,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__tracks_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__tracks_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_tracks_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_lyrics" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "videos_chapters" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"starts_at" numeric
  );
  
  CREATE TABLE "videos_chapters_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "videos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" "enum_videos_provider" DEFAULT 'youtube',
  	"external_id" varchar,
  	"file_id" integer,
  	"poster_id" integer,
  	"min_level" numeric DEFAULT 0,
  	"thread_id" integer,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_videos_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "videos_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_videos_v_version_chapters" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"starts_at" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_videos_v_version_chapters_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_videos_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_provider" "enum__videos_v_version_provider" DEFAULT 'youtube',
  	"version_external_id" varchar,
  	"version_file_id" integer,
  	"version_poster_id" integer,
  	"version_min_level" numeric DEFAULT 0,
  	"version_thread_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__videos_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__videos_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_videos_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "gallery_albums" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_gallery_albums_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "gallery_albums_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_gallery_albums_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__gallery_albums_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__gallery_albums_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_gallery_albums_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "gallery_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"album_id" integer,
  	"min_level" numeric DEFAULT 0,
  	"blurhash" varchar,
  	"taken_at" timestamp(3) with time zone,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_gallery_items_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "gallery_items_locales" (
  	"caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "gallery_items_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer,
  	"private_media_id" integer
  );
  
  CREATE TABLE "_gallery_items_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_album_id" integer,
  	"version_min_level" numeric DEFAULT 0,
  	"version_blurhash" varchar,
  	"version_taken_at" timestamp(3) with time zone,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__gallery_items_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__gallery_items_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_gallery_items_v_locales" (
  	"version_caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_gallery_items_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer,
  	"private_media_id" integer
  );
  
  CREATE TABLE "events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"country_code" varchar,
  	"starts_at" timestamp(3) with time zone,
  	"timezone" varchar DEFAULT 'Europe/Kyiv',
  	"ticket_url" varchar,
  	"status" "events_business_status" DEFAULT 'scheduled',
  	"lat" numeric,
  	"lng" numeric,
  	"going_count" numeric DEFAULT 0,
  	"thread_id" integer,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_events_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "events_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"description" jsonb,
  	"city" varchar,
  	"venue" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_events_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_country_code" varchar,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_timezone" varchar DEFAULT 'Europe/Kyiv',
  	"version_ticket_url" varchar,
  	"version_status" "_events_v_version_business_status" DEFAULT 'scheduled',
  	"version_lat" numeric,
  	"version_lng" numeric,
  	"version_going_count" numeric DEFAULT 0,
  	"version_thread_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__events_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__events_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_events_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_description" jsonb,
  	"version_city" varchar,
  	"version_venue" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "event_attendance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"event_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"type" "enum_event_attendance_type" DEFAULT 'going' NOT NULL,
  	"verified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ticket_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"event_id" integer NOT NULL,
  	"code_hash" varchar NOT NULL,
  	"claimed_by_id" integer,
  	"claimed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "posts_tags_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"cover_id" integer,
  	"category_id" integer,
  	"author_id" integer,
  	"min_level" numeric DEFAULT 0,
  	"reading_time" numeric,
  	"pinned" boolean DEFAULT false,
  	"legacy_url" varchar,
  	"legacy_id" varchar,
  	"thread_id" integer,
  	"published_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_posts_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "posts_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"subtitle" varchar,
  	"excerpt" varchar,
  	"body" jsonb,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"seo_image_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_posts_v_version_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_posts_v_version_tags_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_posts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_cover_id" integer,
  	"version_category_id" integer,
  	"version_author_id" integer,
  	"version_min_level" numeric DEFAULT 0,
  	"version_reading_time" numeric,
  	"version_pinned" boolean DEFAULT false,
  	"version_legacy_url" varchar,
  	"version_legacy_id" varchar,
  	"version_thread_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__posts_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__posts_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_posts_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_subtitle" varchar,
  	"version_excerpt" varchar,
  	"version_body" jsonb,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"version_seo_image_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "post_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_post_categories_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "post_categories_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_post_categories_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__post_categories_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__post_categories_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_post_categories_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"pinned" boolean DEFAULT false,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_news_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "news_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_news_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_pinned" boolean DEFAULT false,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__news_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__news_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_news_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pages_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"image_id" integer,
  	"button_label" varchar,
  	"button_path" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_reels_field" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_manifesto" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_audience_checklist_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_stats_row_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "pages_blocks_stats_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_film_strip" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_episode_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_column_list_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_column_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_chat_f_a_q" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_viewfinder_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_label" varchar,
  	"button_path" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"body" jsonb,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"video_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_divider" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"locale" "_locales",
  	"reels_id" integer,
  	"media_id" integer,
  	"plans_id" integer,
  	"faqs_id" integer
  );
  
  CREATE TABLE "_pages_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"image_id" integer,
  	"button_label" varchar,
  	"button_path" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_reels_field" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_manifesto" (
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
  
  CREATE TABLE "_pages_v_blocks_audience_checklist_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_stats_row_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_stats_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_film_strip" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_episode_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_column_list_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_column_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_chat_f_a_q" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_viewfinder_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_label" varchar,
  	"button_path" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"body" jsonb,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"video_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_divider" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_version_available_locales" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__pages_v_version_available_locales",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_key" varchar,
  	"version_status" "_pages_v_version_business_status" DEFAULT 'draft',
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__pages_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_pages_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_body" jsonb,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"locale" "_locales",
  	"reels_id" integer,
  	"media_id" integer,
  	"plans_id" integer,
  	"faqs_id" integer
  );
  
  CREATE TABLE "faqs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"group" varchar,
  	"sort" numeric DEFAULT 0,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_faqs_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "faqs_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_faqs_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_group" varchar,
  	"version_sort" numeric DEFAULT 0,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__faqs_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__faqs_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_faqs_v_locales" (
  	"version_question" varchar,
  	"version_answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "redirects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from_path" varchar NOT NULL,
  	"to_path" varchar NOT NULL,
  	"locale" "enum_redirects_locale" DEFAULT 'ru' NOT NULL,
  	"status" numeric DEFAULT 301 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"platform" "enum_reels_platform",
  	"kind" "enum_reels_kind" DEFAULT 'reel',
  	"poster_id" integer,
  	"video_id" integer,
  	"url" varchar,
  	"views" numeric DEFAULT 0,
  	"likes" numeric DEFAULT 0,
  	"sort" numeric DEFAULT 0,
  	"is_featured" boolean DEFAULT false,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_reels_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "reels_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "reels_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer,
  	"tracks_id" integer,
  	"events_id" integer,
  	"courses_id" integer,
  	"fan_uploads_id" integer
  );
  
  CREATE TABLE "_reels_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_platform" "enum__reels_v_version_platform",
  	"version_kind" "enum__reels_v_version_kind" DEFAULT 'reel',
  	"version_poster_id" integer,
  	"version_video_id" integer,
  	"version_url" varchar,
  	"version_views" numeric DEFAULT 0,
  	"version_likes" numeric DEFAULT 0,
  	"version_sort" numeric DEFAULT 0,
  	"version_is_featured" boolean DEFAULT false,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__reels_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__reels_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_reels_v_locales" (
  	"version_title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_reels_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer,
  	"tracks_id" integer,
  	"events_id" integer,
  	"courses_id" integer,
  	"fan_uploads_id" integer
  );
  
  CREATE TABLE "courses_episodes_lessons" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"duration" numeric
  );
  
  CREATE TABLE "courses_episodes_lessons_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_episodes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"number" numeric,
  	"release_date" timestamp(3) with time zone,
  	"cover_id" integer,
  	"is_free_preview" boolean DEFAULT false
  );
  
  CREATE TABLE "courses_episodes_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "courses_stats_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses_audience_checklist_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_outcomes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses_outcomes_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_testimonials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer
  );
  
  CREATE TABLE "courses_testimonials_locales" (
  	"name" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_tariffs_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"included" boolean DEFAULT true
  );
  
  CREATE TABLE "courses_tariffs_features_locales" (
  	"text" varchar,
  	"tooltip" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_tariffs_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"currency" "enum_courses_tariffs_prices_currency",
  	"amount" numeric,
  	"vip_amount" numeric
  );
  
  CREATE TABLE "courses_tariffs_installment_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"currency" "enum_courses_tariffs_installment_prices_currency",
  	"amount" numeric
  );
  
  CREATE TABLE "courses_tariffs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"style" "enum_courses_tariffs_style" DEFAULT 'paper',
  	"installment_months" numeric,
  	"seats_total" numeric,
  	"seats_left" numeric,
  	"status" "enum_courses_tariffs_status" DEFAULT 'available',
  	"access_after_season_months" numeric
  );
  
  CREATE TABLE "courses_tariffs_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_annotations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"x" numeric,
  	"y" numeric,
  	"anchor" "enum_courses_annotations_anchor" DEFAULT 'center'
  );
  
  CREATE TABLE "courses_annotations_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"image_id" integer,
  	"button_label" varchar,
  	"button_path" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_reels_field" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_manifesto" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_audience_checklist_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "courses_blocks_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_stats_row_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "courses_blocks_stats_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_film_strip" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_episode_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_column_list_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "courses_blocks_column_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_chat_f_a_q" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_viewfinder_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_label" varchar,
  	"button_path" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"body" jsonb,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"video_id" integer,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses_blocks_divider" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "courses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"cover_id" integer,
  	"level" numeric DEFAULT 0,
  	"status" "courses_business_status" DEFAULT 'comingSoon',
  	"instructor_user_id" integer,
  	"schedule_start_date" timestamp(3) with time zone,
  	"schedule_end_date" timestamp(3) with time zone,
  	"external_checkout_url" varchar,
  	"native_checkout_enabled" boolean DEFAULT false,
  	"min_level_discount" numeric DEFAULT 0,
  	"order" numeric DEFAULT 0,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_courses_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "courses_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"promise" varchar,
  	"description" jsonb,
  	"duration_label" varchar,
  	"instructor_name" varchar,
  	"instructor_bio" varchar,
  	"schedule_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "courses_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"locale" "_locales",
  	"faqs_id" integer,
  	"reels_id" integer,
  	"media_id" integer,
  	"plans_id" integer
  );
  
  CREATE TABLE "_courses_v_version_episodes_lessons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"duration" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_episodes_lessons_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_episodes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" numeric,
  	"release_date" timestamp(3) with time zone,
  	"cover_id" integer,
  	"is_free_preview" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_episodes_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_stats_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_audience_checklist_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_outcomes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_outcomes_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_testimonials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_testimonials_locales" (
  	"name" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_tariffs_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"included" boolean DEFAULT true,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_tariffs_features_locales" (
  	"text" varchar,
  	"tooltip" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_tariffs_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"currency" "enum__courses_v_version_tariffs_prices_currency",
  	"amount" numeric,
  	"vip_amount" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_tariffs_installment_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"currency" "enum__courses_v_version_tariffs_installment_prices_currency",
  	"amount" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_tariffs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"style" "enum__courses_v_version_tariffs_style" DEFAULT 'paper',
  	"installment_months" numeric,
  	"seats_total" numeric,
  	"seats_left" numeric,
  	"status" "enum__courses_v_version_tariffs_status" DEFAULT 'available',
  	"access_after_season_months" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_tariffs_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_version_annotations" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"x" numeric,
  	"y" numeric,
  	"anchor" "enum__courses_v_version_annotations_anchor" DEFAULT 'center',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_version_annotations_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_blocks_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"image_id" integer,
  	"button_label" varchar,
  	"button_path" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_reels_field" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_manifesto" (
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
  
  CREATE TABLE "_courses_v_blocks_audience_checklist_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_audience_checklist" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_stats_row_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_stats_row" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_film_strip" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_episode_carousel" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_column_list_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_column_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_chat_f_a_q" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_viewfinder_c_t_a" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_label" varchar,
  	"button_path" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_rich_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"body" jsonb,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"video_id" integer,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v_blocks_divider" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_courses_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_cover_id" integer,
  	"version_level" numeric DEFAULT 0,
  	"version_status" "_courses_v_version_business_status" DEFAULT 'comingSoon',
  	"version_instructor_user_id" integer,
  	"version_schedule_start_date" timestamp(3) with time zone,
  	"version_schedule_end_date" timestamp(3) with time zone,
  	"version_external_checkout_url" varchar,
  	"version_native_checkout_enabled" boolean DEFAULT false,
  	"version_min_level_discount" numeric DEFAULT 0,
  	"version_order" numeric DEFAULT 0,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__courses_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__courses_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_courses_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_promise" varchar,
  	"version_description" jsonb,
  	"version_duration_label" varchar,
  	"version_instructor_name" varchar,
  	"version_instructor_bio" varchar,
  	"version_schedule_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_courses_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"locale" "_locales",
  	"faqs_id" integer,
  	"reels_id" integer,
  	"media_id" integer,
  	"plans_id" integer
  );
  
  CREATE TABLE "course_waitlist" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer NOT NULL,
  	"email" varchar NOT NULL,
  	"user_id_id" integer,
  	"locale" "enum_course_waitlist_locale" DEFAULT 'ru' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "course_enrollments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"course_id" integer NOT NULL,
  	"source" "enum_course_enrollments_source" DEFAULT 'manual' NOT NULL,
  	"granted_at" timestamp(3) with time zone NOT NULL,
  	"expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "plans_perks" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "plans_perks_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "plans_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"currency" "enum_plans_prices_currency" NOT NULL,
  	"interval" "enum_plans_prices_interval" NOT NULL,
  	"amount" numeric NOT NULL
  );
  
  CREATE TABLE "plans" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"level" numeric NOT NULL,
  	"sort" numeric DEFAULT 0,
  	"is_active" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "plans_locales" (
  	"name" varchar NOT NULL,
  	"tagline" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"plan_id" integer NOT NULL,
  	"status" "enum_subscriptions_status" DEFAULT 'pending' NOT NULL,
  	"provider" "enum_subscriptions_provider" DEFAULT 'fake' NOT NULL,
  	"provider_subscription_id" varchar,
  	"current_period_start" timestamp(3) with time zone,
  	"current_period_end" timestamp(3) with time zone,
  	"cancel_at_period_end" boolean DEFAULT false,
  	"canceled_at" timestamp(3) with time zone,
  	"grace_ends_at" timestamp(3) with time zone,
  	"currency" "enum_subscriptions_currency" NOT NULL,
  	"amount" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"subscription_id" integer,
  	"order_id" integer,
  	"course_id" integer,
  	"provider" "enum_payments_provider" DEFAULT 'fake' NOT NULL,
  	"provider_payment_id" varchar,
  	"idempotency_key" varchar NOT NULL,
  	"status" "enum_payments_status" DEFAULT 'pending' NOT NULL,
  	"amount" numeric NOT NULL,
  	"currency" "enum_payments_currency" NOT NULL,
  	"payload" jsonb,
  	"paid_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "promo_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"type" "enum_promo_codes_type" NOT NULL,
  	"value" numeric NOT NULL,
  	"currency" "enum_promo_codes_currency",
  	"max_uses" numeric,
  	"used_count" numeric DEFAULT 0,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"plan_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "gift_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"plan_id" integer NOT NULL,
  	"months" numeric NOT NULL,
  	"buyer_id" integer NOT NULL,
  	"redeemed_by_id" integer,
  	"redeemed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "webhook_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"provider" "enum_webhook_events_provider" NOT NULL,
  	"event_id" varchar NOT NULL,
  	"payload" jsonb NOT NULL,
  	"status" "enum_webhook_events_status" DEFAULT 'pending' NOT NULL,
  	"attempts" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_product_categories_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "product_categories_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_product_categories_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__product_categories_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__product_categories_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_product_categories_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "products_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"currency" "enum_products_prices_currency",
  	"amount" numeric,
  	"vip_amount" numeric
  );
  
  CREATE TABLE "products_variants_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "products_variants_options_locales" (
  	"name" varchar,
  	"value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "products_variants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"sku" varchar,
  	"stock" numeric DEFAULT 0,
  	"reserved" numeric DEFAULT 0
  );
  
  CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category_id" integer,
  	"is_active" boolean DEFAULT false,
  	"is_drop" boolean DEFAULT false,
  	"drop_at" timestamp(3) with time zone,
  	"is_preorder" boolean DEFAULT false,
  	"vip_early_access_minutes" numeric DEFAULT 0,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "products_locales" (
  	"title" varchar,
  	"slug" varchar,
  	"description" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "_products_v_version_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"currency" "enum__products_v_version_prices_currency",
  	"amount" numeric,
  	"vip_amount" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_variants_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_variants_options_locales" (
  	"name" varchar,
  	"value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_products_v_version_variants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"sku" varchar,
  	"stock" numeric DEFAULT 0,
  	"reserved" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_category_id" integer,
  	"version_is_active" boolean DEFAULT false,
  	"version_is_drop" boolean DEFAULT false,
  	"version_drop_at" timestamp(3) with time zone,
  	"version_is_preorder" boolean DEFAULT false,
  	"version_vip_early_access_minutes" numeric DEFAULT 0,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__products_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_products_v_locales" (
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_description" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "carts_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"sku" varchar NOT NULL,
  	"qty" numeric NOT NULL
  );
  
  CREATE TABLE "carts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer,
  	"token" varchar NOT NULL,
  	"currency" "enum_carts_currency" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"sku" varchar NOT NULL,
  	"title_snapshot" varchar NOT NULL,
  	"price" numeric NOT NULL,
  	"qty" numeric NOT NULL
  );
  
  CREATE TABLE "orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"number" varchar NOT NULL,
  	"status" "enum_orders_status" DEFAULT 'pending' NOT NULL,
  	"currency" "enum_orders_currency" NOT NULL,
  	"subtotal" numeric NOT NULL,
  	"discount" numeric DEFAULT 0 NOT NULL,
  	"shipping_cost" numeric DEFAULT 0 NOT NULL,
  	"total" numeric NOT NULL,
  	"shipping_method" "enum_orders_shipping_method" NOT NULL,
  	"address" jsonb,
  	"comment" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stock_reservations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"sku" varchar NOT NULL,
  	"cart_id" integer NOT NULL,
  	"qty" numeric NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ad_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"company" varchar NOT NULL,
  	"contact_name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"message" varchar NOT NULL,
  	"status" "enum_ad_requests_status" DEFAULT 'new' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "page_views" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"path" varchar NOT NULL,
  	"locale" "enum_page_views_locale" NOT NULL,
  	"referrer_host" varchar DEFAULT '',
  	"utm_source" varchar DEFAULT '',
  	"utm_medium" varchar DEFAULT '',
  	"utm_campaign" varchar DEFAULT '',
  	"count" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "short_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"target_path" varchar NOT NULL,
  	"clicks" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "forum_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"is_vip_only" boolean DEFAULT false,
  	"is_adult" boolean DEFAULT false,
  	"sort" numeric DEFAULT 0,
  	"threads_count" numeric DEFAULT 0,
  	"posts_count" numeric DEFAULT 0,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_forum_categories_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "forum_categories_locales" (
  	"slug" varchar,
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_forum_categories_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_is_vip_only" boolean DEFAULT false,
  	"version_is_adult" boolean DEFAULT false,
  	"version_sort" numeric DEFAULT 0,
  	"version_threads_count" numeric DEFAULT 0,
  	"version_posts_count" numeric DEFAULT 0,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__forum_categories_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__forum_categories_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_forum_categories_v_locales" (
  	"version_slug" varchar,
  	"version_title" varchar,
  	"version_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "threads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category_id" integer NOT NULL,
  	"author_id" integer NOT NULL,
  	"title" varchar NOT NULL,
  	"body" jsonb NOT NULL,
  	"language" "enum_threads_language" DEFAULT 'ru' NOT NULL,
  	"is_pinned" boolean DEFAULT false,
  	"is_locked" boolean DEFAULT false,
  	"is_official" boolean DEFAULT false,
  	"linked_collection" "enum_threads_linked_collection",
  	"linked_id" numeric,
  	"replies_count" numeric DEFAULT 0,
  	"reactions_count" numeric DEFAULT 0,
  	"views_count" numeric DEFAULT 0,
  	"hot_score" numeric DEFAULT 0,
  	"last_post_at" timestamp(3) with time zone,
  	"deleted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts_forum" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"thread_id" integer NOT NULL,
  	"author_id" integer NOT NULL,
  	"parent_id" integer,
  	"depth" numeric DEFAULT 0 NOT NULL,
  	"body" jsonb NOT NULL,
  	"status" "enum_posts_forum_status" DEFAULT 'pending' NOT NULL,
  	"reactions_count" numeric DEFAULT 0,
  	"edited_at" timestamp(3) with time zone,
  	"deleted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "post_revisions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer NOT NULL,
  	"body" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"target_collection" "enum_reactions_target_collection" NOT NULL,
  	"target_id" numeric NOT NULL,
  	"type" "enum_reactions_type" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "thread_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"thread_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "mentions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer NOT NULL,
  	"mentioned_user_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "favorites" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"target_collection" "enum_favorites_target_collection" NOT NULL,
  	"target_id" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fan_uploads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"author_id" integer NOT NULL,
  	"kind" "enum_fan_uploads_kind" NOT NULL,
  	"source" "enum_fan_uploads_source" DEFAULT 'upload' NOT NULL,
  	"media_id" integer,
  	"poster_id" integer,
  	"duration_sec" numeric,
  	"caption" varchar,
  	"language" "enum_fan_uploads_language" DEFAULT 'ru' NOT NULL,
  	"city" varchar,
  	"country_code" varchar,
  	"status" "enum_fan_uploads_status" DEFAULT 'pending' NOT NULL,
  	"rejected_reason" varchar,
  	"likes_count" numeric DEFAULT 0,
  	"views_count" numeric DEFAULT 0,
  	"contest_id" integer,
  	"linked_event_id" integer,
  	"linked_track_id" integer,
  	"perceptual_hash" varchar,
  	"approved_at" timestamp(3) with time zone,
  	"is_fan_video_of_the_week" boolean DEFAULT false,
  	"artist_reply_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fan_uploads_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "contests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"voting_ends_at" timestamp(3) with time zone,
  	"status" "contests_business_status" DEFAULT 'upcoming',
  	"winner_upload_id" integer,
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_contests_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "contests_locales" (
  	"slug" varchar,
  	"title" varchar,
  	"rules" jsonb,
  	"prize" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_contests_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ends_at" timestamp(3) with time zone,
  	"version_voting_ends_at" timestamp(3) with time zone,
  	"version_status" "_contests_v_version_business_status" DEFAULT 'upcoming',
  	"version_winner_upload_id" integer,
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__contests_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__contests_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_contests_v_locales" (
  	"version_slug" varchar,
  	"version_title" varchar,
  	"version_rules" jsonb,
  	"version_prize" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "contest_votes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"contest_id" integer NOT NULL,
  	"upload_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fan_of_month" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"month" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fan_of_month_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "badges" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"icon_id" integer,
  	"rarity" "enum_badges_rarity" DEFAULT 'common' NOT NULL,
  	"criteria" jsonb,
  	"is_secret" boolean DEFAULT false,
  	"is_active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "badges_locales" (
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "user_badges" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"badge_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"awarded_at" timestamp(3) with time zone NOT NULL,
  	"awarded_by_id" integer,
  	"pinned_position" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "xp_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"type" "enum_xp_events_type" NOT NULL,
  	"amount" numeric NOT NULL,
  	"subject_collection" "enum_xp_events_subject_collection",
  	"subject_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"reporter_id" integer NOT NULL,
  	"target_collection" "enum_reports_target_collection" NOT NULL,
  	"target_id" numeric NOT NULL,
  	"reason" "enum_reports_reason" NOT NULL,
  	"details" varchar,
  	"status" "enum_reports_status" DEFAULT 'pending' NOT NULL,
  	"handled_by_id" integer,
  	"handled_at" timestamp(3) with time zone,
  	"priority" "enum_reports_priority" DEFAULT 'normal',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "moderation_actions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"moderator_id" integer NOT NULL,
  	"target_user_id" integer,
  	"target_collection" "enum_moderation_actions_target_collection",
  	"target_id" numeric,
  	"action" "enum_moderation_actions_action" NOT NULL,
  	"reason" varchar NOT NULL,
  	"duration_minutes" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "appeals" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"action_id" integer NOT NULL,
  	"message" varchar NOT NULL,
  	"status" "enum_appeals_status" DEFAULT 'pending' NOT NULL,
  	"decided_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "word_filters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"locale" "enum_word_filters_locale" DEFAULT 'any' NOT NULL,
  	"pattern" varchar NOT NULL,
  	"kind" "enum_word_filters_kind" DEFAULT 'word' NOT NULL,
  	"severity" "enum_word_filters_severity" DEFAULT 'review' NOT NULL,
  	"category" "enum_word_filters_category" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notification_prefs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"channel" "enum_notification_prefs_channel" NOT NULL,
  	"type" "enum_notification_prefs_type" NOT NULL,
  	"enabled" boolean DEFAULT true NOT NULL,
  	"quiet_from" varchar,
  	"quiet_to" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notifications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"type" "enum_notifications_type" NOT NULL,
  	"payload" jsonb,
  	"read_at" timestamp(3) with time zone,
  	"group_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notification_deliveries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"notification_id" integer NOT NULL,
  	"channel" "enum_notification_deliveries_channel" NOT NULL,
  	"status" "enum_notification_deliveries_status" DEFAULT 'pending' NOT NULL,
  	"error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "telegram_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"chat_id" varchar NOT NULL,
  	"linked_at" timestamp(3) with time zone,
  	"token_hash" varchar,
  	"token_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "announcements_channels" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_announcements_channels",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "announcements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"audience" "enum_announcements_audience" DEFAULT 'all',
  	"published_at" timestamp(3) with time zone,
  	"min_level" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_announcements_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "announcements_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_announcements_v_version_channels" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__announcements_v_version_channels",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_announcements_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ends_at" timestamp(3) with time zone,
  	"version_audience" "enum__announcements_v_version_audience" DEFAULT 'all',
  	"version_published_at" timestamp(3) with time zone,
  	"version_min_level" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__announcements_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__announcements_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_announcements_v_locales" (
  	"version_title" varchar,
  	"version_body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site_settings_social_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_social_links_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_contact_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_contact_emails_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_media_kit_numbers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" numeric NOT NULL,
  	"measured_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "site_settings_media_kit_numbers_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_feature_overrides" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"feature" "enum_site_settings_feature_overrides_feature" NOT NULL,
  	"enabled" boolean DEFAULT false
  );
  
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_roles";
  CREATE TYPE "public"."enum_users_roles" AS ENUM('fan', 'vip', 'moderator', 'artist', 'admin');
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_roles" USING "value"::"public"."enum_users_roles";
  ALTER TABLE "pages" ALTER COLUMN "status" DROP DEFAULT;
  ALTER TABLE "pages" ALTER COLUMN "status" SET DATA TYPE "public"."pages_business_status" USING "status"::text::"public"."pages_business_status";
  ALTER TABLE "pages" ALTER COLUMN "status" SET DEFAULT 'draft';
  ALTER TABLE "pages" ALTER COLUMN "status" DROP NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "slug" DROP NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "body" DROP NOT NULL;
  ALTER TABLE "users" ADD COLUMN "nickname" varchar;
  UPDATE "users" SET "nickname" = 'fan_' || "id"::text;
  ALTER TABLE "users" ALTER COLUMN "nickname" SET NOT NULL;
  ALTER TABLE "users" ADD COLUMN "name" varchar;
  ALTER TABLE "users" ADD COLUMN "telegram_id" varchar;
  ALTER TABLE "users" ADD COLUMN "telegram_username" varchar;
  ALTER TABLE "users" ADD COLUMN "avatar_id" integer;
  ALTER TABLE "users" ADD COLUMN "bio" varchar;
  ALTER TABLE "users" ADD COLUMN "birth_year" numeric;
  ALTER TABLE "users" ADD COLUMN "timezone" varchar DEFAULT 'UTC' NOT NULL;
  ALTER TABLE "users" ADD COLUMN "xp" numeric DEFAULT 0;
  ALTER TABLE "users" ADD COLUMN "level" numeric DEFAULT 1;
  ALTER TABLE "users" ADD COLUMN "consent_pd_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "consent_rules_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "adult_confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "consent_pd_version" varchar;
  ALTER TABLE "users" ADD COLUMN "consent_rules_version" varchar;
  ALTER TABLE "users" ADD COLUMN "last_seen_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "banned_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "banned_reason" varchar;
  ALTER TABLE "users" ADD COLUMN "shadow_banned_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "muted_until" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "privacy_public_profile" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_badges" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_uploads" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "privacy_show_city" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "city" varchar;
  ALTER TABLE "users" ADD COLUMN "country_code" varchar;
  ALTER TABLE "users" ADD COLUMN "member_number" numeric;
  CREATE SEQUENCE "member_number_seq";
  UPDATE "users" SET "member_number" = "id";
  SELECT setval('member_number_seq', GREATEST(COALESCE((SELECT max(member_number)::bigint FROM users), 0), 1), EXISTS(SELECT 1 FROM users));
  ALTER TABLE "users" ALTER COLUMN "member_number" SET NOT NULL;
  ALTER TABLE "users" ALTER COLUMN "member_number" SET DEFAULT nextval('member_number_seq');
  ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "blurhash" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_filename" varchar;
  ALTER TABLE "pages" ADD COLUMN "key" varchar;
  ALTER TABLE "pages" ADD COLUMN "published_at" timestamp(3) with time zone;
  ALTER TABLE "pages" ADD COLUMN "min_level" numeric DEFAULT 0;
  ALTER TABLE "pages" ADD COLUMN "_status" "enum_pages_status" DEFAULT 'draft';
  UPDATE "pages" SET "_status" = "status"::text::enum_pages_status, "key" = 'page_' || "id"::text;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "social_accounts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "private_media_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "albums_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tracks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "videos_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gallery_albums_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gallery_items_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "events_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "event_attendance_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ticket_codes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "posts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "news_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "faqs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "redirects_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reels_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "courses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_waitlist_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_enrollments_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "plans_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payments_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "promo_codes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gift_subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "webhook_events_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "carts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "orders_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_reservations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ad_requests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "page_views_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "short_links_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "forum_categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "threads_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "posts_forum_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "post_revisions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reactions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "thread_subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "mentions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "favorites_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fan_uploads_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "contests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "contest_votes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fan_of_month_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "badges_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "user_badges_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "xp_events_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reports_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "moderation_actions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "appeals_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "word_filters_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notification_prefs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notifications_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notification_deliveries_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "telegram_links_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "announcements_id" integer;
  ALTER TABLE "site_settings_locales" ADD COLUMN "site_title" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "site_description" varchar;
  ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "private_media_locales" ADD CONSTRAINT "private_media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums_links" ADD CONSTRAINT "albums_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums" ADD CONSTRAINT "albums_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "albums_locales" ADD CONSTRAINT "albums_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v_version_links" ADD CONSTRAINT "_albums_v_version_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_albums_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_parent_id_albums_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v_locales" ADD CONSTRAINT "_albums_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_albums_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tracks" ADD CONSTRAINT "tracks_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tracks" ADD CONSTRAINT "tracks_audio_id_private_media_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tracks_locales" ADD CONSTRAINT "tracks_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_tracks_v" ADD CONSTRAINT "_tracks_v_parent_id_tracks_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tracks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_tracks_v" ADD CONSTRAINT "_tracks_v_version_album_id_albums_id_fk" FOREIGN KEY ("version_album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_tracks_v" ADD CONSTRAINT "_tracks_v_version_audio_id_private_media_id_fk" FOREIGN KEY ("version_audio_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_tracks_v_locales" ADD CONSTRAINT "_tracks_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_tracks_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "videos_chapters" ADD CONSTRAINT "videos_chapters_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "videos_chapters_locales" ADD CONSTRAINT "videos_chapters_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."videos_chapters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "videos" ADD CONSTRAINT "videos_file_id_private_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "videos" ADD CONSTRAINT "videos_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "videos" ADD CONSTRAINT "videos_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "videos_locales" ADD CONSTRAINT "videos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_videos_v_version_chapters" ADD CONSTRAINT "_videos_v_version_chapters_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_videos_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_videos_v_version_chapters_locales" ADD CONSTRAINT "_videos_v_version_chapters_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_videos_v_version_chapters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_videos_v" ADD CONSTRAINT "_videos_v_parent_id_videos_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_videos_v" ADD CONSTRAINT "_videos_v_version_file_id_private_media_id_fk" FOREIGN KEY ("version_file_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_videos_v" ADD CONSTRAINT "_videos_v_version_poster_id_media_id_fk" FOREIGN KEY ("version_poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_videos_v" ADD CONSTRAINT "_videos_v_version_thread_id_threads_id_fk" FOREIGN KEY ("version_thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_videos_v_locales" ADD CONSTRAINT "_videos_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_videos_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gallery_albums_locales" ADD CONSTRAINT "gallery_albums_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gallery_albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gallery_albums_v" ADD CONSTRAINT "_gallery_albums_v_parent_id_gallery_albums_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."gallery_albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_gallery_albums_v_locales" ADD CONSTRAINT "_gallery_albums_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_gallery_albums_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_album_id_gallery_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."gallery_albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gallery_items_locales" ADD CONSTRAINT "gallery_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gallery_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gallery_items_rels" ADD CONSTRAINT "gallery_items_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."gallery_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gallery_items_rels" ADD CONSTRAINT "gallery_items_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gallery_items_rels" ADD CONSTRAINT "gallery_items_rels_private_media_fk" FOREIGN KEY ("private_media_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gallery_items_v" ADD CONSTRAINT "_gallery_items_v_parent_id_gallery_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."gallery_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_gallery_items_v" ADD CONSTRAINT "_gallery_items_v_version_album_id_gallery_albums_id_fk" FOREIGN KEY ("version_album_id") REFERENCES "public"."gallery_albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_gallery_items_v_locales" ADD CONSTRAINT "_gallery_items_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_gallery_items_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gallery_items_v_rels" ADD CONSTRAINT "_gallery_items_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_gallery_items_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gallery_items_v_rels" ADD CONSTRAINT "_gallery_items_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_gallery_items_v_rels" ADD CONSTRAINT "_gallery_items_v_rels_private_media_fk" FOREIGN KEY ("private_media_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_locales" ADD CONSTRAINT "events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_parent_id_events_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_thread_id_threads_id_fk" FOREIGN KEY ("version_thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v_locales" ADD CONSTRAINT "_events_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "event_attendance" ADD CONSTRAINT "event_attendance_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "event_attendance" ADD CONSTRAINT "event_attendance_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ticket_codes" ADD CONSTRAINT "ticket_codes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ticket_codes" ADD CONSTRAINT "ticket_codes_claimed_by_id_users_id_fk" FOREIGN KEY ("claimed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_tags" ADD CONSTRAINT "posts_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_tags_locales" ADD CONSTRAINT "posts_tags_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_category_id_post_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."post_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_locales" ADD CONSTRAINT "posts_locales_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_locales" ADD CONSTRAINT "posts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_version_tags" ADD CONSTRAINT "_posts_v_version_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_version_tags_locales" ADD CONSTRAINT "_posts_v_version_tags_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v_version_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_category_id_post_categories_id_fk" FOREIGN KEY ("version_category_id") REFERENCES "public"."post_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_author_id_users_id_fk" FOREIGN KEY ("version_author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_thread_id_threads_id_fk" FOREIGN KEY ("version_thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_locales" ADD CONSTRAINT "_posts_v_locales_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_locales" ADD CONSTRAINT "_posts_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "post_categories_locales" ADD CONSTRAINT "post_categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."post_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_post_categories_v" ADD CONSTRAINT "_post_categories_v_parent_id_post_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."post_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_post_categories_v_locales" ADD CONSTRAINT "_post_categories_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_post_categories_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_locales" ADD CONSTRAINT "news_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_parent_id_news_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v_locales" ADD CONSTRAINT "_news_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_news_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_hero" ADD CONSTRAINT "pages_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_hero" ADD CONSTRAINT "pages_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_reels_field" ADD CONSTRAINT "pages_blocks_reels_field_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_manifesto" ADD CONSTRAINT "pages_blocks_manifesto_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_audience_checklist_items" ADD CONSTRAINT "pages_blocks_audience_checklist_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_audience_checklist" ADD CONSTRAINT "pages_blocks_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_stats_row_items" ADD CONSTRAINT "pages_blocks_stats_row_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_stats_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_stats_row" ADD CONSTRAINT "pages_blocks_stats_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_film_strip" ADD CONSTRAINT "pages_blocks_film_strip_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_episode_carousel" ADD CONSTRAINT "pages_blocks_episode_carousel_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_episode_carousel" ADD CONSTRAINT "pages_blocks_episode_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_column_list_items" ADD CONSTRAINT "pages_blocks_column_list_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_column_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_column_list" ADD CONSTRAINT "pages_blocks_column_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_plans" ADD CONSTRAINT "pages_blocks_plans_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_plans" ADD CONSTRAINT "pages_blocks_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_chat_f_a_q" ADD CONSTRAINT "pages_blocks_chat_f_a_q_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_viewfinder_c_t_a" ADD CONSTRAINT "pages_blocks_viewfinder_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_rich_text" ADD CONSTRAINT "pages_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed" ADD CONSTRAINT "pages_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed" ADD CONSTRAINT "pages_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_divider" ADD CONSTRAINT "pages_blocks_divider_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_reels_fk" FOREIGN KEY ("reels_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero" ADD CONSTRAINT "_pages_v_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero" ADD CONSTRAINT "_pages_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_reels_field" ADD CONSTRAINT "_pages_v_blocks_reels_field_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_manifesto" ADD CONSTRAINT "_pages_v_blocks_manifesto_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_audience_checklist_items" ADD CONSTRAINT "_pages_v_blocks_audience_checklist_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_audience_checklist" ADD CONSTRAINT "_pages_v_blocks_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_stats_row_items" ADD CONSTRAINT "_pages_v_blocks_stats_row_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_stats_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_stats_row" ADD CONSTRAINT "_pages_v_blocks_stats_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_film_strip" ADD CONSTRAINT "_pages_v_blocks_film_strip_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_episode_carousel" ADD CONSTRAINT "_pages_v_blocks_episode_carousel_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_episode_carousel" ADD CONSTRAINT "_pages_v_blocks_episode_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_column_list_items" ADD CONSTRAINT "_pages_v_blocks_column_list_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_column_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_column_list" ADD CONSTRAINT "_pages_v_blocks_column_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_plans" ADD CONSTRAINT "_pages_v_blocks_plans_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_plans" ADD CONSTRAINT "_pages_v_blocks_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_chat_f_a_q" ADD CONSTRAINT "_pages_v_blocks_chat_f_a_q_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_viewfinder_c_t_a" ADD CONSTRAINT "_pages_v_blocks_viewfinder_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_rich_text" ADD CONSTRAINT "_pages_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD CONSTRAINT "_pages_v_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD CONSTRAINT "_pages_v_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_divider" ADD CONSTRAINT "_pages_v_blocks_divider_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_available_locales" ADD CONSTRAINT "_pages_v_version_available_locales_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_reels_fk" FOREIGN KEY ("reels_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "faqs_locales" ADD CONSTRAINT "faqs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_faqs_v" ADD CONSTRAINT "_faqs_v_parent_id_faqs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."faqs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_faqs_v_locales" ADD CONSTRAINT "_faqs_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_faqs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels" ADD CONSTRAINT "reels_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reels" ADD CONSTRAINT "reels_video_id_private_media_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reels_locales" ADD CONSTRAINT "reels_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_tracks_fk" FOREIGN KEY ("tracks_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reels_rels" ADD CONSTRAINT "reels_rels_fan_uploads_fk" FOREIGN KEY ("fan_uploads_id") REFERENCES "public"."fan_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v" ADD CONSTRAINT "_reels_v_parent_id_reels_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."reels"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_reels_v" ADD CONSTRAINT "_reels_v_version_poster_id_media_id_fk" FOREIGN KEY ("version_poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_reels_v" ADD CONSTRAINT "_reels_v_version_video_id_private_media_id_fk" FOREIGN KEY ("version_video_id") REFERENCES "public"."private_media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_reels_v_locales" ADD CONSTRAINT "_reels_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_reels_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_reels_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_tracks_fk" FOREIGN KEY ("tracks_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_reels_v_rels" ADD CONSTRAINT "_reels_v_rels_fan_uploads_fk" FOREIGN KEY ("fan_uploads_id") REFERENCES "public"."fan_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_episodes_lessons" ADD CONSTRAINT "courses_episodes_lessons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_episodes_lessons_locales" ADD CONSTRAINT "courses_episodes_lessons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_episodes_lessons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_episodes" ADD CONSTRAINT "courses_episodes_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_episodes" ADD CONSTRAINT "courses_episodes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_episodes_locales" ADD CONSTRAINT "courses_episodes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_stats" ADD CONSTRAINT "courses_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_stats_locales" ADD CONSTRAINT "courses_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_audience_checklist" ADD CONSTRAINT "courses_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_audience_checklist_locales" ADD CONSTRAINT "courses_audience_checklist_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_outcomes" ADD CONSTRAINT "courses_outcomes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_outcomes_locales" ADD CONSTRAINT "courses_outcomes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_outcomes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_testimonials" ADD CONSTRAINT "courses_testimonials_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_testimonials" ADD CONSTRAINT "courses_testimonials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_testimonials_locales" ADD CONSTRAINT "courses_testimonials_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_testimonials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs_features" ADD CONSTRAINT "courses_tariffs_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs_features_locales" ADD CONSTRAINT "courses_tariffs_features_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_tariffs_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs_prices" ADD CONSTRAINT "courses_tariffs_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs_installment_prices" ADD CONSTRAINT "courses_tariffs_installment_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs" ADD CONSTRAINT "courses_tariffs_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_tariffs" ADD CONSTRAINT "courses_tariffs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_tariffs_locales" ADD CONSTRAINT "courses_tariffs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_annotations" ADD CONSTRAINT "courses_annotations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_annotations_locales" ADD CONSTRAINT "courses_annotations_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_annotations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_hero" ADD CONSTRAINT "courses_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_hero" ADD CONSTRAINT "courses_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_reels_field" ADD CONSTRAINT "courses_blocks_reels_field_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_manifesto" ADD CONSTRAINT "courses_blocks_manifesto_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_audience_checklist_items" ADD CONSTRAINT "courses_blocks_audience_checklist_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_blocks_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_audience_checklist" ADD CONSTRAINT "courses_blocks_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_stats_row_items" ADD CONSTRAINT "courses_blocks_stats_row_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_blocks_stats_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_stats_row" ADD CONSTRAINT "courses_blocks_stats_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_film_strip" ADD CONSTRAINT "courses_blocks_film_strip_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_episode_carousel" ADD CONSTRAINT "courses_blocks_episode_carousel_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_episode_carousel" ADD CONSTRAINT "courses_blocks_episode_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_column_list_items" ADD CONSTRAINT "courses_blocks_column_list_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_blocks_column_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_column_list" ADD CONSTRAINT "courses_blocks_column_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_plans" ADD CONSTRAINT "courses_blocks_plans_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_plans" ADD CONSTRAINT "courses_blocks_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_chat_f_a_q" ADD CONSTRAINT "courses_blocks_chat_f_a_q_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_viewfinder_c_t_a" ADD CONSTRAINT "courses_blocks_viewfinder_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_rich_text" ADD CONSTRAINT "courses_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_video_embed" ADD CONSTRAINT "courses_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_blocks_video_embed" ADD CONSTRAINT "courses_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_blocks_divider" ADD CONSTRAINT "courses_blocks_divider_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses" ADD CONSTRAINT "courses_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses" ADD CONSTRAINT "courses_instructor_user_id_users_id_fk" FOREIGN KEY ("instructor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "courses_locales" ADD CONSTRAINT "courses_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_reels_fk" FOREIGN KEY ("reels_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_episodes_lessons" ADD CONSTRAINT "_courses_v_version_episodes_lessons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_episodes_lessons_locales" ADD CONSTRAINT "_courses_v_version_episodes_lessons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_episodes_lessons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_episodes" ADD CONSTRAINT "_courses_v_version_episodes_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_version_episodes" ADD CONSTRAINT "_courses_v_version_episodes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_episodes_locales" ADD CONSTRAINT "_courses_v_version_episodes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_episodes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_stats" ADD CONSTRAINT "_courses_v_version_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_stats_locales" ADD CONSTRAINT "_courses_v_version_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_audience_checklist" ADD CONSTRAINT "_courses_v_version_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_audience_checklist_locales" ADD CONSTRAINT "_courses_v_version_audience_checklist_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_outcomes" ADD CONSTRAINT "_courses_v_version_outcomes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_outcomes_locales" ADD CONSTRAINT "_courses_v_version_outcomes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_outcomes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_testimonials" ADD CONSTRAINT "_courses_v_version_testimonials_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_version_testimonials" ADD CONSTRAINT "_courses_v_version_testimonials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_testimonials_locales" ADD CONSTRAINT "_courses_v_version_testimonials_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_testimonials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs_features" ADD CONSTRAINT "_courses_v_version_tariffs_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs_features_locales" ADD CONSTRAINT "_courses_v_version_tariffs_features_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_tariffs_features"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs_prices" ADD CONSTRAINT "_courses_v_version_tariffs_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs_installment_prices" ADD CONSTRAINT "_courses_v_version_tariffs_installment_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs" ADD CONSTRAINT "_courses_v_version_tariffs_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs" ADD CONSTRAINT "_courses_v_version_tariffs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_tariffs_locales" ADD CONSTRAINT "_courses_v_version_tariffs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_tariffs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_annotations" ADD CONSTRAINT "_courses_v_version_annotations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_version_annotations_locales" ADD CONSTRAINT "_courses_v_version_annotations_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_version_annotations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_hero" ADD CONSTRAINT "_courses_v_blocks_hero_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_hero" ADD CONSTRAINT "_courses_v_blocks_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_reels_field" ADD CONSTRAINT "_courses_v_blocks_reels_field_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_manifesto" ADD CONSTRAINT "_courses_v_blocks_manifesto_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_audience_checklist_items" ADD CONSTRAINT "_courses_v_blocks_audience_checklist_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_blocks_audience_checklist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_audience_checklist" ADD CONSTRAINT "_courses_v_blocks_audience_checklist_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_stats_row_items" ADD CONSTRAINT "_courses_v_blocks_stats_row_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_blocks_stats_row"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_stats_row" ADD CONSTRAINT "_courses_v_blocks_stats_row_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_film_strip" ADD CONSTRAINT "_courses_v_blocks_film_strip_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_episode_carousel" ADD CONSTRAINT "_courses_v_blocks_episode_carousel_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_episode_carousel" ADD CONSTRAINT "_courses_v_blocks_episode_carousel_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_column_list_items" ADD CONSTRAINT "_courses_v_blocks_column_list_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v_blocks_column_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_column_list" ADD CONSTRAINT "_courses_v_blocks_column_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_plans" ADD CONSTRAINT "_courses_v_blocks_plans_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_plans" ADD CONSTRAINT "_courses_v_blocks_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_chat_f_a_q" ADD CONSTRAINT "_courses_v_blocks_chat_f_a_q_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_viewfinder_c_t_a" ADD CONSTRAINT "_courses_v_blocks_viewfinder_c_t_a_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_rich_text" ADD CONSTRAINT "_courses_v_blocks_rich_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_video_embed" ADD CONSTRAINT "_courses_v_blocks_video_embed_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_video_embed" ADD CONSTRAINT "_courses_v_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_blocks_divider" ADD CONSTRAINT "_courses_v_blocks_divider_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v" ADD CONSTRAINT "_courses_v_parent_id_courses_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v" ADD CONSTRAINT "_courses_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v" ADD CONSTRAINT "_courses_v_version_instructor_user_id_users_id_fk" FOREIGN KEY ("version_instructor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_courses_v_locales" ADD CONSTRAINT "_courses_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_rels" ADD CONSTRAINT "_courses_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_courses_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_rels" ADD CONSTRAINT "_courses_v_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_rels" ADD CONSTRAINT "_courses_v_rels_reels_fk" FOREIGN KEY ("reels_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_rels" ADD CONSTRAINT "_courses_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_courses_v_rels" ADD CONSTRAINT "_courses_v_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_waitlist" ADD CONSTRAINT "course_waitlist_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_waitlist" ADD CONSTRAINT "course_waitlist_user_id_id_users_id_fk" FOREIGN KEY ("user_id_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "plans_perks" ADD CONSTRAINT "plans_perks_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "plans_perks_locales" ADD CONSTRAINT "plans_perks_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."plans_perks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "plans_prices" ADD CONSTRAINT "plans_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "plans_locales" ADD CONSTRAINT "plans_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_subscriptions" ADD CONSTRAINT "gift_subscriptions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_subscriptions" ADD CONSTRAINT "gift_subscriptions_buyer_id_users_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_subscriptions" ADD CONSTRAINT "gift_subscriptions_redeemed_by_id_users_id_fk" FOREIGN KEY ("redeemed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_categories_locales" ADD CONSTRAINT "product_categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_product_categories_v" ADD CONSTRAINT "_product_categories_v_parent_id_product_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_product_categories_v_locales" ADD CONSTRAINT "_product_categories_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_product_categories_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_prices" ADD CONSTRAINT "products_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_variants_options" ADD CONSTRAINT "products_variants_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_variants_options_locales" ADD CONSTRAINT "products_variants_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_variants_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_variants" ADD CONSTRAINT "products_variants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_category_id_product_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_locales" ADD CONSTRAINT "products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_prices" ADD CONSTRAINT "_products_v_version_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_variants_options" ADD CONSTRAINT "_products_v_version_variants_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_variants_options_locales" ADD CONSTRAINT "_products_v_version_variants_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_variants_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_variants" ADD CONSTRAINT "_products_v_version_variants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_parent_id_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_category_id_product_categories_id_fk" FOREIGN KEY ("version_category_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_locales" ADD CONSTRAINT "_products_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "forum_categories_locales" ADD CONSTRAINT "forum_categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forum_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_forum_categories_v" ADD CONSTRAINT "_forum_categories_v_parent_id_forum_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."forum_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_forum_categories_v_locales" ADD CONSTRAINT "_forum_categories_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_forum_categories_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "threads" ADD CONSTRAINT "threads_category_id_forum_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."forum_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "threads" ADD CONSTRAINT "threads_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_forum" ADD CONSTRAINT "posts_forum_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_forum" ADD CONSTRAINT "posts_forum_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_forum" ADD CONSTRAINT "posts_forum_parent_id_posts_forum_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts_forum"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "post_revisions" ADD CONSTRAINT "post_revisions_post_id_posts_forum_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts_forum"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reactions" ADD CONSTRAINT "reactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "thread_subscriptions" ADD CONSTRAINT "thread_subscriptions_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "thread_subscriptions" ADD CONSTRAINT "thread_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "mentions" ADD CONSTRAINT "mentions_post_id_posts_forum_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts_forum"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "mentions" ADD CONSTRAINT "mentions_mentioned_user_id_users_id_fk" FOREIGN KEY ("mentioned_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_linked_event_id_events_id_fk" FOREIGN KEY ("linked_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_linked_track_id_tracks_id_fk" FOREIGN KEY ("linked_track_id") REFERENCES "public"."tracks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads" ADD CONSTRAINT "fan_uploads_artist_reply_id_videos_id_fk" FOREIGN KEY ("artist_reply_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_uploads_texts" ADD CONSTRAINT "fan_uploads_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."fan_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contests" ADD CONSTRAINT "contests_winner_upload_id_fan_uploads_id_fk" FOREIGN KEY ("winner_upload_id") REFERENCES "public"."fan_uploads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contests_locales" ADD CONSTRAINT "contests_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."contests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_contests_v" ADD CONSTRAINT "_contests_v_parent_id_contests_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."contests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_contests_v" ADD CONSTRAINT "_contests_v_version_winner_upload_id_fan_uploads_id_fk" FOREIGN KEY ("version_winner_upload_id") REFERENCES "public"."fan_uploads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_contests_v_locales" ADD CONSTRAINT "_contests_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_contests_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contest_votes" ADD CONSTRAINT "contest_votes_contest_id_contests_id_fk" FOREIGN KEY ("contest_id") REFERENCES "public"."contests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contest_votes" ADD CONSTRAINT "contest_votes_upload_id_fan_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."fan_uploads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contest_votes" ADD CONSTRAINT "contest_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_of_month" ADD CONSTRAINT "fan_of_month_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fan_of_month_locales" ADD CONSTRAINT "fan_of_month_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."fan_of_month"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "badges" ADD CONSTRAINT "badges_icon_id_media_id_fk" FOREIGN KEY ("icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "badges_locales" ADD CONSTRAINT "badges_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."badges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_badges_id_fk" FOREIGN KEY ("badge_id") REFERENCES "public"."badges"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_awarded_by_id_users_id_fk" FOREIGN KEY ("awarded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reports" ADD CONSTRAINT "reports_handled_by_id_users_id_fk" FOREIGN KEY ("handled_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_moderator_id_users_id_fk" FOREIGN KEY ("moderator_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appeals" ADD CONSTRAINT "appeals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appeals" ADD CONSTRAINT "appeals_action_id_moderation_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."moderation_actions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appeals" ADD CONSTRAINT "appeals_decided_by_id_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notification_prefs" ADD CONSTRAINT "notification_prefs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "telegram_links" ADD CONSTRAINT "telegram_links_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "announcements_channels" ADD CONSTRAINT "announcements_channels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "announcements_locales" ADD CONSTRAINT "announcements_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_announcements_v_version_channels" ADD CONSTRAINT "_announcements_v_version_channels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_announcements_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_announcements_v" ADD CONSTRAINT "_announcements_v_parent_id_announcements_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."announcements"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_announcements_v_locales" ADD CONSTRAINT "_announcements_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_announcements_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_social_links" ADD CONSTRAINT "site_settings_social_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_social_links_locales" ADD CONSTRAINT "site_settings_social_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_social_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_contact_emails" ADD CONSTRAINT "site_settings_contact_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_contact_emails_locales" ADD CONSTRAINT "site_settings_contact_emails_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_contact_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_media_kit_numbers" ADD CONSTRAINT "site_settings_media_kit_numbers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_media_kit_numbers_locales" ADD CONSTRAINT "site_settings_media_kit_numbers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_media_kit_numbers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_feature_overrides" ADD CONSTRAINT "site_settings_feature_overrides_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "social_accounts_user_idx" ON "social_accounts" USING btree ("user_id");
  CREATE INDEX "social_accounts_provider_idx" ON "social_accounts" USING btree ("provider");
  CREATE INDEX "social_accounts_provider_id_idx" ON "social_accounts" USING btree ("provider_id");
  CREATE INDEX "social_accounts_updated_at_idx" ON "social_accounts" USING btree ("updated_at");
  CREATE INDEX "social_accounts_created_at_idx" ON "social_accounts" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_providerId_idx" ON "social_accounts" USING btree ("provider","provider_id");
  CREATE INDEX "private_media_blurhash_idx" ON "private_media" USING btree ("blurhash");
  CREATE INDEX "private_media_updated_at_idx" ON "private_media" USING btree ("updated_at");
  CREATE INDEX "private_media_created_at_idx" ON "private_media" USING btree ("created_at");
  CREATE UNIQUE INDEX "private_media_filename_idx" ON "private_media" USING btree ("filename");
  CREATE INDEX "private_media_alt_idx" ON "private_media_locales" USING btree ("alt","_locale");
  CREATE UNIQUE INDEX "private_media_locales_locale_parent_id_unique" ON "private_media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "private_media_locales_parent_id_idx" ON "private_media_locales" USING btree ("_parent_id");
  CREATE INDEX "albums_links_order_idx" ON "albums_links" USING btree ("_order");
  CREATE INDEX "albums_links_parent_id_idx" ON "albums_links" USING btree ("_parent_id");
  CREATE INDEX "albums_links_platform_idx" ON "albums_links" USING btree ("platform");
  CREATE INDEX "albums_links_url_idx" ON "albums_links" USING btree ("url");
  CREATE INDEX "albums_type_idx" ON "albums" USING btree ("type");
  CREATE INDEX "albums_release_date_idx" ON "albums" USING btree ("release_date");
  CREATE INDEX "albums_cover_idx" ON "albums" USING btree ("cover_id");
  CREATE INDEX "albums_is_published_idx" ON "albums" USING btree ("is_published");
  CREATE INDEX "albums_published_at_idx" ON "albums" USING btree ("published_at");
  CREATE INDEX "albums_min_level_idx" ON "albums" USING btree ("min_level");
  CREATE INDEX "albums_updated_at_idx" ON "albums" USING btree ("updated_at");
  CREATE INDEX "albums_created_at_idx" ON "albums" USING btree ("created_at");
  CREATE INDEX "albums__status_idx" ON "albums" USING btree ("_status");
  CREATE INDEX "albums_title_idx" ON "albums_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "albums_slug_idx" ON "albums_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "albums_locales_locale_parent_id_unique" ON "albums_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "albums_locales_parent_id_idx" ON "albums_locales" USING btree ("_parent_id");
  CREATE INDEX "_albums_v_version_links_order_idx" ON "_albums_v_version_links" USING btree ("_order");
  CREATE INDEX "_albums_v_version_links_parent_id_idx" ON "_albums_v_version_links" USING btree ("_parent_id");
  CREATE INDEX "_albums_v_version_links_platform_idx" ON "_albums_v_version_links" USING btree ("platform");
  CREATE INDEX "_albums_v_version_links_url_idx" ON "_albums_v_version_links" USING btree ("url");
  CREATE INDEX "_albums_v_parent_idx" ON "_albums_v" USING btree ("parent_id");
  CREATE INDEX "_albums_v_version_version_type_idx" ON "_albums_v" USING btree ("version_type");
  CREATE INDEX "_albums_v_version_version_release_date_idx" ON "_albums_v" USING btree ("version_release_date");
  CREATE INDEX "_albums_v_version_version_cover_idx" ON "_albums_v" USING btree ("version_cover_id");
  CREATE INDEX "_albums_v_version_version_is_published_idx" ON "_albums_v" USING btree ("version_is_published");
  CREATE INDEX "_albums_v_version_version_published_at_idx" ON "_albums_v" USING btree ("version_published_at");
  CREATE INDEX "_albums_v_version_version_min_level_idx" ON "_albums_v" USING btree ("version_min_level");
  CREATE INDEX "_albums_v_version_version_updated_at_idx" ON "_albums_v" USING btree ("version_updated_at");
  CREATE INDEX "_albums_v_version_version_created_at_idx" ON "_albums_v" USING btree ("version_created_at");
  CREATE INDEX "_albums_v_version_version__status_idx" ON "_albums_v" USING btree ("version__status");
  CREATE INDEX "_albums_v_created_at_idx" ON "_albums_v" USING btree ("created_at");
  CREATE INDEX "_albums_v_updated_at_idx" ON "_albums_v" USING btree ("updated_at");
  CREATE INDEX "_albums_v_snapshot_idx" ON "_albums_v" USING btree ("snapshot");
  CREATE INDEX "_albums_v_published_locale_idx" ON "_albums_v" USING btree ("published_locale");
  CREATE INDEX "_albums_v_latest_idx" ON "_albums_v" USING btree ("latest");
  CREATE INDEX "_albums_v_version_version_title_idx" ON "_albums_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_albums_v_version_version_slug_idx" ON "_albums_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_albums_v_locales_locale_parent_id_unique" ON "_albums_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_albums_v_locales_parent_id_idx" ON "_albums_v_locales" USING btree ("_parent_id");
  CREATE INDEX "tracks_album_idx" ON "tracks" USING btree ("album_id");
  CREATE INDEX "tracks_duration_idx" ON "tracks" USING btree ("duration");
  CREATE INDEX "tracks_audio_idx" ON "tracks" USING btree ("audio_id");
  CREATE INDEX "tracks_min_level_idx" ON "tracks" USING btree ("min_level");
  CREATE INDEX "tracks_is_explicit_idx" ON "tracks" USING btree ("is_explicit");
  CREATE INDEX "tracks_play_count_idx" ON "tracks" USING btree ("play_count");
  CREATE INDEX "tracks_position_idx" ON "tracks" USING btree ("position");
  CREATE INDEX "tracks_published_at_idx" ON "tracks" USING btree ("published_at");
  CREATE INDEX "tracks_updated_at_idx" ON "tracks" USING btree ("updated_at");
  CREATE INDEX "tracks_created_at_idx" ON "tracks" USING btree ("created_at");
  CREATE INDEX "tracks__status_idx" ON "tracks" USING btree ("_status");
  CREATE INDEX "tracks_title_idx" ON "tracks_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "tracks_slug_idx" ON "tracks_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "tracks_locales_locale_parent_id_unique" ON "tracks_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "tracks_locales_parent_id_idx" ON "tracks_locales" USING btree ("_parent_id");
  CREATE INDEX "_tracks_v_parent_idx" ON "_tracks_v" USING btree ("parent_id");
  CREATE INDEX "_tracks_v_version_version_album_idx" ON "_tracks_v" USING btree ("version_album_id");
  CREATE INDEX "_tracks_v_version_version_duration_idx" ON "_tracks_v" USING btree ("version_duration");
  CREATE INDEX "_tracks_v_version_version_audio_idx" ON "_tracks_v" USING btree ("version_audio_id");
  CREATE INDEX "_tracks_v_version_version_min_level_idx" ON "_tracks_v" USING btree ("version_min_level");
  CREATE INDEX "_tracks_v_version_version_is_explicit_idx" ON "_tracks_v" USING btree ("version_is_explicit");
  CREATE INDEX "_tracks_v_version_version_play_count_idx" ON "_tracks_v" USING btree ("version_play_count");
  CREATE INDEX "_tracks_v_version_version_position_idx" ON "_tracks_v" USING btree ("version_position");
  CREATE INDEX "_tracks_v_version_version_published_at_idx" ON "_tracks_v" USING btree ("version_published_at");
  CREATE INDEX "_tracks_v_version_version_updated_at_idx" ON "_tracks_v" USING btree ("version_updated_at");
  CREATE INDEX "_tracks_v_version_version_created_at_idx" ON "_tracks_v" USING btree ("version_created_at");
  CREATE INDEX "_tracks_v_version_version__status_idx" ON "_tracks_v" USING btree ("version__status");
  CREATE INDEX "_tracks_v_created_at_idx" ON "_tracks_v" USING btree ("created_at");
  CREATE INDEX "_tracks_v_updated_at_idx" ON "_tracks_v" USING btree ("updated_at");
  CREATE INDEX "_tracks_v_snapshot_idx" ON "_tracks_v" USING btree ("snapshot");
  CREATE INDEX "_tracks_v_published_locale_idx" ON "_tracks_v" USING btree ("published_locale");
  CREATE INDEX "_tracks_v_latest_idx" ON "_tracks_v" USING btree ("latest");
  CREATE INDEX "_tracks_v_version_version_title_idx" ON "_tracks_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_tracks_v_version_version_slug_idx" ON "_tracks_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_tracks_v_locales_locale_parent_id_unique" ON "_tracks_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_tracks_v_locales_parent_id_idx" ON "_tracks_v_locales" USING btree ("_parent_id");
  CREATE INDEX "videos_chapters_order_idx" ON "videos_chapters" USING btree ("_order");
  CREATE INDEX "videos_chapters_parent_id_idx" ON "videos_chapters" USING btree ("_parent_id");
  CREATE INDEX "videos_chapters_starts_at_idx" ON "videos_chapters" USING btree ("starts_at");
  CREATE INDEX "videos_chapters_title_idx" ON "videos_chapters_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "videos_chapters_locales_locale_parent_id_unique" ON "videos_chapters_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "videos_chapters_locales_parent_id_idx" ON "videos_chapters_locales" USING btree ("_parent_id");
  CREATE INDEX "videos_provider_idx" ON "videos" USING btree ("provider");
  CREATE INDEX "videos_external_id_idx" ON "videos" USING btree ("external_id");
  CREATE INDEX "videos_file_idx" ON "videos" USING btree ("file_id");
  CREATE INDEX "videos_poster_idx" ON "videos" USING btree ("poster_id");
  CREATE INDEX "videos_min_level_idx" ON "videos" USING btree ("min_level");
  CREATE INDEX "videos_thread_idx" ON "videos" USING btree ("thread_id");
  CREATE INDEX "videos_published_at_idx" ON "videos" USING btree ("published_at");
  CREATE INDEX "videos_updated_at_idx" ON "videos" USING btree ("updated_at");
  CREATE INDEX "videos_created_at_idx" ON "videos" USING btree ("created_at");
  CREATE INDEX "videos__status_idx" ON "videos" USING btree ("_status");
  CREATE INDEX "videos_title_idx" ON "videos_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "videos_slug_idx" ON "videos_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "videos_locales_locale_parent_id_unique" ON "videos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "videos_locales_parent_id_idx" ON "videos_locales" USING btree ("_parent_id");
  CREATE INDEX "_videos_v_version_chapters_order_idx" ON "_videos_v_version_chapters" USING btree ("_order");
  CREATE INDEX "_videos_v_version_chapters_parent_id_idx" ON "_videos_v_version_chapters" USING btree ("_parent_id");
  CREATE INDEX "_videos_v_version_chapters_starts_at_idx" ON "_videos_v_version_chapters" USING btree ("starts_at");
  CREATE INDEX "_videos_v_version_chapters_title_idx" ON "_videos_v_version_chapters_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "_videos_v_version_chapters_locales_locale_parent_id_unique" ON "_videos_v_version_chapters_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_videos_v_version_chapters_locales_parent_id_idx" ON "_videos_v_version_chapters_locales" USING btree ("_parent_id");
  CREATE INDEX "_videos_v_parent_idx" ON "_videos_v" USING btree ("parent_id");
  CREATE INDEX "_videos_v_version_version_provider_idx" ON "_videos_v" USING btree ("version_provider");
  CREATE INDEX "_videos_v_version_version_external_id_idx" ON "_videos_v" USING btree ("version_external_id");
  CREATE INDEX "_videos_v_version_version_file_idx" ON "_videos_v" USING btree ("version_file_id");
  CREATE INDEX "_videos_v_version_version_poster_idx" ON "_videos_v" USING btree ("version_poster_id");
  CREATE INDEX "_videos_v_version_version_min_level_idx" ON "_videos_v" USING btree ("version_min_level");
  CREATE INDEX "_videos_v_version_version_thread_idx" ON "_videos_v" USING btree ("version_thread_id");
  CREATE INDEX "_videos_v_version_version_published_at_idx" ON "_videos_v" USING btree ("version_published_at");
  CREATE INDEX "_videos_v_version_version_updated_at_idx" ON "_videos_v" USING btree ("version_updated_at");
  CREATE INDEX "_videos_v_version_version_created_at_idx" ON "_videos_v" USING btree ("version_created_at");
  CREATE INDEX "_videos_v_version_version__status_idx" ON "_videos_v" USING btree ("version__status");
  CREATE INDEX "_videos_v_created_at_idx" ON "_videos_v" USING btree ("created_at");
  CREATE INDEX "_videos_v_updated_at_idx" ON "_videos_v" USING btree ("updated_at");
  CREATE INDEX "_videos_v_snapshot_idx" ON "_videos_v" USING btree ("snapshot");
  CREATE INDEX "_videos_v_published_locale_idx" ON "_videos_v" USING btree ("published_locale");
  CREATE INDEX "_videos_v_latest_idx" ON "_videos_v" USING btree ("latest");
  CREATE INDEX "_videos_v_version_version_title_idx" ON "_videos_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_videos_v_version_version_slug_idx" ON "_videos_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_videos_v_locales_locale_parent_id_unique" ON "_videos_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_videos_v_locales_parent_id_idx" ON "_videos_v_locales" USING btree ("_parent_id");
  CREATE INDEX "gallery_albums_published_at_idx" ON "gallery_albums" USING btree ("published_at");
  CREATE INDEX "gallery_albums_min_level_idx" ON "gallery_albums" USING btree ("min_level");
  CREATE INDEX "gallery_albums_updated_at_idx" ON "gallery_albums" USING btree ("updated_at");
  CREATE INDEX "gallery_albums_created_at_idx" ON "gallery_albums" USING btree ("created_at");
  CREATE INDEX "gallery_albums__status_idx" ON "gallery_albums" USING btree ("_status");
  CREATE INDEX "gallery_albums_title_idx" ON "gallery_albums_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "gallery_albums_slug_idx" ON "gallery_albums_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "gallery_albums_locales_locale_parent_id_unique" ON "gallery_albums_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "gallery_albums_locales_parent_id_idx" ON "gallery_albums_locales" USING btree ("_parent_id");
  CREATE INDEX "_gallery_albums_v_parent_idx" ON "_gallery_albums_v" USING btree ("parent_id");
  CREATE INDEX "_gallery_albums_v_version_version_published_at_idx" ON "_gallery_albums_v" USING btree ("version_published_at");
  CREATE INDEX "_gallery_albums_v_version_version_min_level_idx" ON "_gallery_albums_v" USING btree ("version_min_level");
  CREATE INDEX "_gallery_albums_v_version_version_updated_at_idx" ON "_gallery_albums_v" USING btree ("version_updated_at");
  CREATE INDEX "_gallery_albums_v_version_version_created_at_idx" ON "_gallery_albums_v" USING btree ("version_created_at");
  CREATE INDEX "_gallery_albums_v_version_version__status_idx" ON "_gallery_albums_v" USING btree ("version__status");
  CREATE INDEX "_gallery_albums_v_created_at_idx" ON "_gallery_albums_v" USING btree ("created_at");
  CREATE INDEX "_gallery_albums_v_updated_at_idx" ON "_gallery_albums_v" USING btree ("updated_at");
  CREATE INDEX "_gallery_albums_v_snapshot_idx" ON "_gallery_albums_v" USING btree ("snapshot");
  CREATE INDEX "_gallery_albums_v_published_locale_idx" ON "_gallery_albums_v" USING btree ("published_locale");
  CREATE INDEX "_gallery_albums_v_latest_idx" ON "_gallery_albums_v" USING btree ("latest");
  CREATE INDEX "_gallery_albums_v_version_version_title_idx" ON "_gallery_albums_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_gallery_albums_v_version_version_slug_idx" ON "_gallery_albums_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_gallery_albums_v_locales_locale_parent_id_unique" ON "_gallery_albums_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_gallery_albums_v_locales_parent_id_idx" ON "_gallery_albums_v_locales" USING btree ("_parent_id");
  CREATE INDEX "gallery_items_album_idx" ON "gallery_items" USING btree ("album_id");
  CREATE INDEX "gallery_items_min_level_idx" ON "gallery_items" USING btree ("min_level");
  CREATE INDEX "gallery_items_blurhash_idx" ON "gallery_items" USING btree ("blurhash");
  CREATE INDEX "gallery_items_taken_at_idx" ON "gallery_items" USING btree ("taken_at");
  CREATE INDEX "gallery_items_published_at_idx" ON "gallery_items" USING btree ("published_at");
  CREATE INDEX "gallery_items_updated_at_idx" ON "gallery_items" USING btree ("updated_at");
  CREATE INDEX "gallery_items_created_at_idx" ON "gallery_items" USING btree ("created_at");
  CREATE INDEX "gallery_items__status_idx" ON "gallery_items" USING btree ("_status");
  CREATE UNIQUE INDEX "gallery_items_locales_locale_parent_id_unique" ON "gallery_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "gallery_items_locales_parent_id_idx" ON "gallery_items_locales" USING btree ("_parent_id");
  CREATE INDEX "gallery_items_rels_order_idx" ON "gallery_items_rels" USING btree ("order");
  CREATE INDEX "gallery_items_rels_parent_idx" ON "gallery_items_rels" USING btree ("parent_id");
  CREATE INDEX "gallery_items_rels_path_idx" ON "gallery_items_rels" USING btree ("path");
  CREATE INDEX "gallery_items_rels_media_id_idx" ON "gallery_items_rels" USING btree ("media_id");
  CREATE INDEX "gallery_items_rels_private_media_id_idx" ON "gallery_items_rels" USING btree ("private_media_id");
  CREATE INDEX "_gallery_items_v_parent_idx" ON "_gallery_items_v" USING btree ("parent_id");
  CREATE INDEX "_gallery_items_v_version_version_album_idx" ON "_gallery_items_v" USING btree ("version_album_id");
  CREATE INDEX "_gallery_items_v_version_version_min_level_idx" ON "_gallery_items_v" USING btree ("version_min_level");
  CREATE INDEX "_gallery_items_v_version_version_blurhash_idx" ON "_gallery_items_v" USING btree ("version_blurhash");
  CREATE INDEX "_gallery_items_v_version_version_taken_at_idx" ON "_gallery_items_v" USING btree ("version_taken_at");
  CREATE INDEX "_gallery_items_v_version_version_published_at_idx" ON "_gallery_items_v" USING btree ("version_published_at");
  CREATE INDEX "_gallery_items_v_version_version_updated_at_idx" ON "_gallery_items_v" USING btree ("version_updated_at");
  CREATE INDEX "_gallery_items_v_version_version_created_at_idx" ON "_gallery_items_v" USING btree ("version_created_at");
  CREATE INDEX "_gallery_items_v_version_version__status_idx" ON "_gallery_items_v" USING btree ("version__status");
  CREATE INDEX "_gallery_items_v_created_at_idx" ON "_gallery_items_v" USING btree ("created_at");
  CREATE INDEX "_gallery_items_v_updated_at_idx" ON "_gallery_items_v" USING btree ("updated_at");
  CREATE INDEX "_gallery_items_v_snapshot_idx" ON "_gallery_items_v" USING btree ("snapshot");
  CREATE INDEX "_gallery_items_v_published_locale_idx" ON "_gallery_items_v" USING btree ("published_locale");
  CREATE INDEX "_gallery_items_v_latest_idx" ON "_gallery_items_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_gallery_items_v_locales_locale_parent_id_unique" ON "_gallery_items_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_gallery_items_v_locales_parent_id_idx" ON "_gallery_items_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_gallery_items_v_rels_order_idx" ON "_gallery_items_v_rels" USING btree ("order");
  CREATE INDEX "_gallery_items_v_rels_parent_idx" ON "_gallery_items_v_rels" USING btree ("parent_id");
  CREATE INDEX "_gallery_items_v_rels_path_idx" ON "_gallery_items_v_rels" USING btree ("path");
  CREATE INDEX "_gallery_items_v_rels_media_id_idx" ON "_gallery_items_v_rels" USING btree ("media_id");
  CREATE INDEX "_gallery_items_v_rels_private_media_id_idx" ON "_gallery_items_v_rels" USING btree ("private_media_id");
  CREATE INDEX "events_country_code_idx" ON "events" USING btree ("country_code");
  CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");
  CREATE INDEX "events_timezone_idx" ON "events" USING btree ("timezone");
  CREATE INDEX "events_ticket_url_idx" ON "events" USING btree ("ticket_url");
  CREATE INDEX "events_status_idx" ON "events" USING btree ("status");
  CREATE INDEX "events_lat_idx" ON "events" USING btree ("lat");
  CREATE INDEX "events_lng_idx" ON "events" USING btree ("lng");
  CREATE INDEX "events_going_count_idx" ON "events" USING btree ("going_count");
  CREATE INDEX "events_thread_idx" ON "events" USING btree ("thread_id");
  CREATE INDEX "events_published_at_idx" ON "events" USING btree ("published_at");
  CREATE INDEX "events_min_level_idx" ON "events" USING btree ("min_level");
  CREATE INDEX "events_updated_at_idx" ON "events" USING btree ("updated_at");
  CREATE INDEX "events_created_at_idx" ON "events" USING btree ("created_at");
  CREATE INDEX "events__status_idx" ON "events" USING btree ("_status");
  CREATE INDEX "events_title_idx" ON "events_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "events_slug_idx" ON "events_locales" USING btree ("slug","_locale");
  CREATE INDEX "events_city_idx" ON "events_locales" USING btree ("city","_locale");
  CREATE INDEX "events_venue_idx" ON "events_locales" USING btree ("venue","_locale");
  CREATE UNIQUE INDEX "events_locales_locale_parent_id_unique" ON "events_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "events_locales_parent_id_idx" ON "events_locales" USING btree ("_parent_id");
  CREATE INDEX "_events_v_parent_idx" ON "_events_v" USING btree ("parent_id");
  CREATE INDEX "_events_v_version_version_country_code_idx" ON "_events_v" USING btree ("version_country_code");
  CREATE INDEX "_events_v_version_version_starts_at_idx" ON "_events_v" USING btree ("version_starts_at");
  CREATE INDEX "_events_v_version_version_timezone_idx" ON "_events_v" USING btree ("version_timezone");
  CREATE INDEX "_events_v_version_version_ticket_url_idx" ON "_events_v" USING btree ("version_ticket_url");
  CREATE INDEX "_events_v_version_version_status_idx" ON "_events_v" USING btree ("version_status");
  CREATE INDEX "_events_v_version_version_lat_idx" ON "_events_v" USING btree ("version_lat");
  CREATE INDEX "_events_v_version_version_lng_idx" ON "_events_v" USING btree ("version_lng");
  CREATE INDEX "_events_v_version_version_going_count_idx" ON "_events_v" USING btree ("version_going_count");
  CREATE INDEX "_events_v_version_version_thread_idx" ON "_events_v" USING btree ("version_thread_id");
  CREATE INDEX "_events_v_version_version_published_at_idx" ON "_events_v" USING btree ("version_published_at");
  CREATE INDEX "_events_v_version_version_min_level_idx" ON "_events_v" USING btree ("version_min_level");
  CREATE INDEX "_events_v_version_version_updated_at_idx" ON "_events_v" USING btree ("version_updated_at");
  CREATE INDEX "_events_v_version_version_created_at_idx" ON "_events_v" USING btree ("version_created_at");
  CREATE INDEX "_events_v_version_version__status_idx" ON "_events_v" USING btree ("version__status");
  CREATE INDEX "_events_v_created_at_idx" ON "_events_v" USING btree ("created_at");
  CREATE INDEX "_events_v_updated_at_idx" ON "_events_v" USING btree ("updated_at");
  CREATE INDEX "_events_v_snapshot_idx" ON "_events_v" USING btree ("snapshot");
  CREATE INDEX "_events_v_published_locale_idx" ON "_events_v" USING btree ("published_locale");
  CREATE INDEX "_events_v_latest_idx" ON "_events_v" USING btree ("latest");
  CREATE INDEX "_events_v_version_version_title_idx" ON "_events_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_events_v_version_version_slug_idx" ON "_events_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_events_v_version_version_city_idx" ON "_events_v_locales" USING btree ("version_city","_locale");
  CREATE INDEX "_events_v_version_version_venue_idx" ON "_events_v_locales" USING btree ("version_venue","_locale");
  CREATE UNIQUE INDEX "_events_v_locales_locale_parent_id_unique" ON "_events_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_events_v_locales_parent_id_idx" ON "_events_v_locales" USING btree ("_parent_id");
  CREATE INDEX "event_attendance_event_idx" ON "event_attendance" USING btree ("event_id");
  CREATE INDEX "event_attendance_user_idx" ON "event_attendance" USING btree ("user_id");
  CREATE INDEX "event_attendance_type_idx" ON "event_attendance" USING btree ("type");
  CREATE INDEX "event_attendance_verified_at_idx" ON "event_attendance" USING btree ("verified_at");
  CREATE INDEX "event_attendance_updated_at_idx" ON "event_attendance" USING btree ("updated_at");
  CREATE INDEX "event_attendance_created_at_idx" ON "event_attendance" USING btree ("created_at");
  CREATE UNIQUE INDEX "event_user_type_idx" ON "event_attendance" USING btree ("event_id","user_id","type");
  CREATE INDEX "ticket_codes_event_idx" ON "ticket_codes" USING btree ("event_id");
  CREATE UNIQUE INDEX "ticket_codes_code_hash_idx" ON "ticket_codes" USING btree ("code_hash");
  CREATE INDEX "ticket_codes_claimed_by_idx" ON "ticket_codes" USING btree ("claimed_by_id");
  CREATE INDEX "ticket_codes_claimed_at_idx" ON "ticket_codes" USING btree ("claimed_at");
  CREATE INDEX "ticket_codes_updated_at_idx" ON "ticket_codes" USING btree ("updated_at");
  CREATE INDEX "ticket_codes_created_at_idx" ON "ticket_codes" USING btree ("created_at");
  CREATE INDEX "posts_tags_order_idx" ON "posts_tags" USING btree ("_order");
  CREATE INDEX "posts_tags_parent_id_idx" ON "posts_tags" USING btree ("_parent_id");
  CREATE INDEX "posts_tags_text_idx" ON "posts_tags_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "posts_tags_locales_locale_parent_id_unique" ON "posts_tags_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "posts_tags_locales_parent_id_idx" ON "posts_tags_locales" USING btree ("_parent_id");
  CREATE INDEX "posts_cover_idx" ON "posts" USING btree ("cover_id");
  CREATE INDEX "posts_category_idx" ON "posts" USING btree ("category_id");
  CREATE INDEX "posts_author_idx" ON "posts" USING btree ("author_id");
  CREATE INDEX "posts_min_level_idx" ON "posts" USING btree ("min_level");
  CREATE INDEX "posts_reading_time_idx" ON "posts" USING btree ("reading_time");
  CREATE INDEX "posts_pinned_idx" ON "posts" USING btree ("pinned");
  CREATE INDEX "posts_legacy_url_idx" ON "posts" USING btree ("legacy_url");
  CREATE INDEX "posts_legacy_id_idx" ON "posts" USING btree ("legacy_id");
  CREATE INDEX "posts_thread_idx" ON "posts" USING btree ("thread_id");
  CREATE INDEX "posts_published_at_idx" ON "posts" USING btree ("published_at");
  CREATE INDEX "posts_updated_at_idx" ON "posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");
  CREATE INDEX "posts__status_idx" ON "posts" USING btree ("_status");
  CREATE INDEX "posts_title_idx" ON "posts_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "posts_locales" USING btree ("slug","_locale");
  CREATE INDEX "posts_subtitle_idx" ON "posts_locales" USING btree ("subtitle","_locale");
  CREATE INDEX "posts_seo_seo_title_idx" ON "posts_locales" USING btree ("seo_title");
  CREATE INDEX "posts_seo_seo_image_idx" ON "posts_locales" USING btree ("seo_image_id");
  CREATE UNIQUE INDEX "posts_locales_locale_parent_id_unique" ON "posts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "posts_locales_parent_id_idx" ON "posts_locales" USING btree ("_parent_id");
  CREATE INDEX "_posts_v_version_tags_order_idx" ON "_posts_v_version_tags" USING btree ("_order");
  CREATE INDEX "_posts_v_version_tags_parent_id_idx" ON "_posts_v_version_tags" USING btree ("_parent_id");
  CREATE INDEX "_posts_v_version_tags_text_idx" ON "_posts_v_version_tags_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "_posts_v_version_tags_locales_locale_parent_id_unique" ON "_posts_v_version_tags_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_posts_v_version_tags_locales_parent_id_idx" ON "_posts_v_version_tags_locales" USING btree ("_parent_id");
  CREATE INDEX "_posts_v_parent_idx" ON "_posts_v" USING btree ("parent_id");
  CREATE INDEX "_posts_v_version_version_cover_idx" ON "_posts_v" USING btree ("version_cover_id");
  CREATE INDEX "_posts_v_version_version_category_idx" ON "_posts_v" USING btree ("version_category_id");
  CREATE INDEX "_posts_v_version_version_author_idx" ON "_posts_v" USING btree ("version_author_id");
  CREATE INDEX "_posts_v_version_version_min_level_idx" ON "_posts_v" USING btree ("version_min_level");
  CREATE INDEX "_posts_v_version_version_reading_time_idx" ON "_posts_v" USING btree ("version_reading_time");
  CREATE INDEX "_posts_v_version_version_pinned_idx" ON "_posts_v" USING btree ("version_pinned");
  CREATE INDEX "_posts_v_version_version_legacy_url_idx" ON "_posts_v" USING btree ("version_legacy_url");
  CREATE INDEX "_posts_v_version_version_legacy_id_idx" ON "_posts_v" USING btree ("version_legacy_id");
  CREATE INDEX "_posts_v_version_version_thread_idx" ON "_posts_v" USING btree ("version_thread_id");
  CREATE INDEX "_posts_v_version_version_published_at_idx" ON "_posts_v" USING btree ("version_published_at");
  CREATE INDEX "_posts_v_version_version_updated_at_idx" ON "_posts_v" USING btree ("version_updated_at");
  CREATE INDEX "_posts_v_version_version_created_at_idx" ON "_posts_v" USING btree ("version_created_at");
  CREATE INDEX "_posts_v_version_version__status_idx" ON "_posts_v" USING btree ("version__status");
  CREATE INDEX "_posts_v_created_at_idx" ON "_posts_v" USING btree ("created_at");
  CREATE INDEX "_posts_v_updated_at_idx" ON "_posts_v" USING btree ("updated_at");
  CREATE INDEX "_posts_v_snapshot_idx" ON "_posts_v" USING btree ("snapshot");
  CREATE INDEX "_posts_v_published_locale_idx" ON "_posts_v" USING btree ("published_locale");
  CREATE INDEX "_posts_v_latest_idx" ON "_posts_v" USING btree ("latest");
  CREATE INDEX "_posts_v_version_version_title_idx" ON "_posts_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_posts_v_version_version_slug_idx" ON "_posts_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_posts_v_version_version_subtitle_idx" ON "_posts_v_locales" USING btree ("version_subtitle","_locale");
  CREATE INDEX "_posts_v_version_seo_version_seo_title_idx" ON "_posts_v_locales" USING btree ("version_seo_title");
  CREATE INDEX "_posts_v_version_seo_version_seo_image_idx" ON "_posts_v_locales" USING btree ("version_seo_image_id");
  CREATE UNIQUE INDEX "_posts_v_locales_locale_parent_id_unique" ON "_posts_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_posts_v_locales_parent_id_idx" ON "_posts_v_locales" USING btree ("_parent_id");
  CREATE INDEX "post_categories_published_at_idx" ON "post_categories" USING btree ("published_at");
  CREATE INDEX "post_categories_min_level_idx" ON "post_categories" USING btree ("min_level");
  CREATE INDEX "post_categories_updated_at_idx" ON "post_categories" USING btree ("updated_at");
  CREATE INDEX "post_categories_created_at_idx" ON "post_categories" USING btree ("created_at");
  CREATE INDEX "post_categories__status_idx" ON "post_categories" USING btree ("_status");
  CREATE INDEX "post_categories_title_idx" ON "post_categories_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "post_categories_slug_idx" ON "post_categories_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "post_categories_locales_locale_parent_id_unique" ON "post_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "post_categories_locales_parent_id_idx" ON "post_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "_post_categories_v_parent_idx" ON "_post_categories_v" USING btree ("parent_id");
  CREATE INDEX "_post_categories_v_version_version_published_at_idx" ON "_post_categories_v" USING btree ("version_published_at");
  CREATE INDEX "_post_categories_v_version_version_min_level_idx" ON "_post_categories_v" USING btree ("version_min_level");
  CREATE INDEX "_post_categories_v_version_version_updated_at_idx" ON "_post_categories_v" USING btree ("version_updated_at");
  CREATE INDEX "_post_categories_v_version_version_created_at_idx" ON "_post_categories_v" USING btree ("version_created_at");
  CREATE INDEX "_post_categories_v_version_version__status_idx" ON "_post_categories_v" USING btree ("version__status");
  CREATE INDEX "_post_categories_v_created_at_idx" ON "_post_categories_v" USING btree ("created_at");
  CREATE INDEX "_post_categories_v_updated_at_idx" ON "_post_categories_v" USING btree ("updated_at");
  CREATE INDEX "_post_categories_v_snapshot_idx" ON "_post_categories_v" USING btree ("snapshot");
  CREATE INDEX "_post_categories_v_published_locale_idx" ON "_post_categories_v" USING btree ("published_locale");
  CREATE INDEX "_post_categories_v_latest_idx" ON "_post_categories_v" USING btree ("latest");
  CREATE INDEX "_post_categories_v_version_version_title_idx" ON "_post_categories_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_post_categories_v_version_version_slug_idx" ON "_post_categories_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_post_categories_v_locales_locale_parent_id_unique" ON "_post_categories_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_post_categories_v_locales_parent_id_idx" ON "_post_categories_v_locales" USING btree ("_parent_id");
  CREATE INDEX "news_pinned_idx" ON "news" USING btree ("pinned");
  CREATE INDEX "news_published_at_idx" ON "news" USING btree ("published_at");
  CREATE INDEX "news_min_level_idx" ON "news" USING btree ("min_level");
  CREATE INDEX "news_updated_at_idx" ON "news" USING btree ("updated_at");
  CREATE INDEX "news_created_at_idx" ON "news" USING btree ("created_at");
  CREATE INDEX "news__status_idx" ON "news" USING btree ("_status");
  CREATE INDEX "news_title_idx" ON "news_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "news_slug_idx" ON "news_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "news_locales_locale_parent_id_unique" ON "news_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "news_locales_parent_id_idx" ON "news_locales" USING btree ("_parent_id");
  CREATE INDEX "_news_v_parent_idx" ON "_news_v" USING btree ("parent_id");
  CREATE INDEX "_news_v_version_version_pinned_idx" ON "_news_v" USING btree ("version_pinned");
  CREATE INDEX "_news_v_version_version_published_at_idx" ON "_news_v" USING btree ("version_published_at");
  CREATE INDEX "_news_v_version_version_min_level_idx" ON "_news_v" USING btree ("version_min_level");
  CREATE INDEX "_news_v_version_version_updated_at_idx" ON "_news_v" USING btree ("version_updated_at");
  CREATE INDEX "_news_v_version_version_created_at_idx" ON "_news_v" USING btree ("version_created_at");
  CREATE INDEX "_news_v_version_version__status_idx" ON "_news_v" USING btree ("version__status");
  CREATE INDEX "_news_v_created_at_idx" ON "_news_v" USING btree ("created_at");
  CREATE INDEX "_news_v_updated_at_idx" ON "_news_v" USING btree ("updated_at");
  CREATE INDEX "_news_v_snapshot_idx" ON "_news_v" USING btree ("snapshot");
  CREATE INDEX "_news_v_published_locale_idx" ON "_news_v" USING btree ("published_locale");
  CREATE INDEX "_news_v_latest_idx" ON "_news_v" USING btree ("latest");
  CREATE INDEX "_news_v_version_version_title_idx" ON "_news_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_news_v_version_version_slug_idx" ON "_news_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_news_v_locales_locale_parent_id_unique" ON "_news_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_news_v_locales_parent_id_idx" ON "_news_v_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_hero_order_idx" ON "pages_blocks_hero" USING btree ("_order");
  CREATE INDEX "pages_blocks_hero_parent_id_idx" ON "pages_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_hero_path_idx" ON "pages_blocks_hero" USING btree ("_path");
  CREATE INDEX "pages_blocks_hero_locale_idx" ON "pages_blocks_hero" USING btree ("_locale");
  CREATE INDEX "pages_blocks_hero_title_idx" ON "pages_blocks_hero" USING btree ("title");
  CREATE INDEX "pages_blocks_hero_image_idx" ON "pages_blocks_hero" USING btree ("image_id");
  CREATE INDEX "pages_blocks_hero_button_label_idx" ON "pages_blocks_hero" USING btree ("button_label");
  CREATE INDEX "pages_blocks_hero_button_path_idx" ON "pages_blocks_hero" USING btree ("button_path");
  CREATE INDEX "pages_blocks_reels_field_order_idx" ON "pages_blocks_reels_field" USING btree ("_order");
  CREATE INDEX "pages_blocks_reels_field_parent_id_idx" ON "pages_blocks_reels_field" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_reels_field_path_idx" ON "pages_blocks_reels_field" USING btree ("_path");
  CREATE INDEX "pages_blocks_reels_field_locale_idx" ON "pages_blocks_reels_field" USING btree ("_locale");
  CREATE INDEX "pages_blocks_manifesto_order_idx" ON "pages_blocks_manifesto" USING btree ("_order");
  CREATE INDEX "pages_blocks_manifesto_parent_id_idx" ON "pages_blocks_manifesto" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_manifesto_path_idx" ON "pages_blocks_manifesto" USING btree ("_path");
  CREATE INDEX "pages_blocks_manifesto_locale_idx" ON "pages_blocks_manifesto" USING btree ("_locale");
  CREATE INDEX "pages_blocks_manifesto_title_idx" ON "pages_blocks_manifesto" USING btree ("title");
  CREATE INDEX "pages_blocks_audience_checklist_items_order_idx" ON "pages_blocks_audience_checklist_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_audience_checklist_items_parent_id_idx" ON "pages_blocks_audience_checklist_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_audience_checklist_items_locale_idx" ON "pages_blocks_audience_checklist_items" USING btree ("_locale");
  CREATE INDEX "pages_blocks_audience_checklist_items_text_idx" ON "pages_blocks_audience_checklist_items" USING btree ("text");
  CREATE INDEX "pages_blocks_audience_checklist_order_idx" ON "pages_blocks_audience_checklist" USING btree ("_order");
  CREATE INDEX "pages_blocks_audience_checklist_parent_id_idx" ON "pages_blocks_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_audience_checklist_path_idx" ON "pages_blocks_audience_checklist" USING btree ("_path");
  CREATE INDEX "pages_blocks_audience_checklist_locale_idx" ON "pages_blocks_audience_checklist" USING btree ("_locale");
  CREATE INDEX "pages_blocks_audience_checklist_title_idx" ON "pages_blocks_audience_checklist" USING btree ("title");
  CREATE INDEX "pages_blocks_stats_row_items_order_idx" ON "pages_blocks_stats_row_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_stats_row_items_parent_id_idx" ON "pages_blocks_stats_row_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_stats_row_items_locale_idx" ON "pages_blocks_stats_row_items" USING btree ("_locale");
  CREATE INDEX "pages_blocks_stats_row_items_value_idx" ON "pages_blocks_stats_row_items" USING btree ("value");
  CREATE INDEX "pages_blocks_stats_row_items_label_idx" ON "pages_blocks_stats_row_items" USING btree ("label");
  CREATE INDEX "pages_blocks_stats_row_order_idx" ON "pages_blocks_stats_row" USING btree ("_order");
  CREATE INDEX "pages_blocks_stats_row_parent_id_idx" ON "pages_blocks_stats_row" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_stats_row_path_idx" ON "pages_blocks_stats_row" USING btree ("_path");
  CREATE INDEX "pages_blocks_stats_row_locale_idx" ON "pages_blocks_stats_row" USING btree ("_locale");
  CREATE INDEX "pages_blocks_film_strip_order_idx" ON "pages_blocks_film_strip" USING btree ("_order");
  CREATE INDEX "pages_blocks_film_strip_parent_id_idx" ON "pages_blocks_film_strip" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_film_strip_path_idx" ON "pages_blocks_film_strip" USING btree ("_path");
  CREATE INDEX "pages_blocks_film_strip_locale_idx" ON "pages_blocks_film_strip" USING btree ("_locale");
  CREATE INDEX "pages_blocks_film_strip_caption_idx" ON "pages_blocks_film_strip" USING btree ("caption");
  CREATE INDEX "pages_blocks_episode_carousel_order_idx" ON "pages_blocks_episode_carousel" USING btree ("_order");
  CREATE INDEX "pages_blocks_episode_carousel_parent_id_idx" ON "pages_blocks_episode_carousel" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_episode_carousel_path_idx" ON "pages_blocks_episode_carousel" USING btree ("_path");
  CREATE INDEX "pages_blocks_episode_carousel_locale_idx" ON "pages_blocks_episode_carousel" USING btree ("_locale");
  CREATE INDEX "pages_blocks_episode_carousel_course_idx" ON "pages_blocks_episode_carousel" USING btree ("course_id");
  CREATE INDEX "pages_blocks_episode_carousel_title_idx" ON "pages_blocks_episode_carousel" USING btree ("title");
  CREATE INDEX "pages_blocks_column_list_items_order_idx" ON "pages_blocks_column_list_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_column_list_items_parent_id_idx" ON "pages_blocks_column_list_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_column_list_items_locale_idx" ON "pages_blocks_column_list_items" USING btree ("_locale");
  CREATE INDEX "pages_blocks_column_list_items_text_idx" ON "pages_blocks_column_list_items" USING btree ("text");
  CREATE INDEX "pages_blocks_column_list_order_idx" ON "pages_blocks_column_list" USING btree ("_order");
  CREATE INDEX "pages_blocks_column_list_parent_id_idx" ON "pages_blocks_column_list" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_column_list_path_idx" ON "pages_blocks_column_list" USING btree ("_path");
  CREATE INDEX "pages_blocks_column_list_locale_idx" ON "pages_blocks_column_list" USING btree ("_locale");
  CREATE INDEX "pages_blocks_column_list_title_idx" ON "pages_blocks_column_list" USING btree ("title");
  CREATE INDEX "pages_blocks_plans_order_idx" ON "pages_blocks_plans" USING btree ("_order");
  CREATE INDEX "pages_blocks_plans_parent_id_idx" ON "pages_blocks_plans" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_plans_path_idx" ON "pages_blocks_plans" USING btree ("_path");
  CREATE INDEX "pages_blocks_plans_locale_idx" ON "pages_blocks_plans" USING btree ("_locale");
  CREATE INDEX "pages_blocks_plans_course_idx" ON "pages_blocks_plans" USING btree ("course_id");
  CREATE INDEX "pages_blocks_chat_f_a_q_order_idx" ON "pages_blocks_chat_f_a_q" USING btree ("_order");
  CREATE INDEX "pages_blocks_chat_f_a_q_parent_id_idx" ON "pages_blocks_chat_f_a_q" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_chat_f_a_q_path_idx" ON "pages_blocks_chat_f_a_q" USING btree ("_path");
  CREATE INDEX "pages_blocks_chat_f_a_q_locale_idx" ON "pages_blocks_chat_f_a_q" USING btree ("_locale");
  CREATE INDEX "pages_blocks_chat_f_a_q_title_idx" ON "pages_blocks_chat_f_a_q" USING btree ("title");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_order_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("_order");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_parent_id_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_path_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("_path");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_locale_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("_locale");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_title_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("title");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_button_label_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("button_label");
  CREATE INDEX "pages_blocks_viewfinder_c_t_a_button_path_idx" ON "pages_blocks_viewfinder_c_t_a" USING btree ("button_path");
  CREATE INDEX "pages_blocks_rich_text_order_idx" ON "pages_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "pages_blocks_rich_text_parent_id_idx" ON "pages_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_rich_text_path_idx" ON "pages_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "pages_blocks_rich_text_locale_idx" ON "pages_blocks_rich_text" USING btree ("_locale");
  CREATE INDEX "pages_blocks_video_embed_order_idx" ON "pages_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "pages_blocks_video_embed_parent_id_idx" ON "pages_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_video_embed_path_idx" ON "pages_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "pages_blocks_video_embed_locale_idx" ON "pages_blocks_video_embed" USING btree ("_locale");
  CREATE INDEX "pages_blocks_video_embed_video_idx" ON "pages_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "pages_blocks_video_embed_caption_idx" ON "pages_blocks_video_embed" USING btree ("caption");
  CREATE INDEX "pages_blocks_divider_order_idx" ON "pages_blocks_divider" USING btree ("_order");
  CREATE INDEX "pages_blocks_divider_parent_id_idx" ON "pages_blocks_divider" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_divider_path_idx" ON "pages_blocks_divider" USING btree ("_path");
  CREATE INDEX "pages_blocks_divider_locale_idx" ON "pages_blocks_divider" USING btree ("_locale");
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_locale_idx" ON "pages_rels" USING btree ("locale");
  CREATE INDEX "pages_rels_reels_id_idx" ON "pages_rels" USING btree ("reels_id","locale");
  CREATE INDEX "pages_rels_media_id_idx" ON "pages_rels" USING btree ("media_id","locale");
  CREATE INDEX "pages_rels_plans_id_idx" ON "pages_rels" USING btree ("plans_id","locale");
  CREATE INDEX "pages_rels_faqs_id_idx" ON "pages_rels" USING btree ("faqs_id","locale");
  CREATE INDEX "_pages_v_blocks_hero_order_idx" ON "_pages_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_hero_parent_id_idx" ON "_pages_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_hero_path_idx" ON "_pages_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_hero_locale_idx" ON "_pages_v_blocks_hero" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_hero_title_idx" ON "_pages_v_blocks_hero" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_hero_image_idx" ON "_pages_v_blocks_hero" USING btree ("image_id");
  CREATE INDEX "_pages_v_blocks_hero_button_label_idx" ON "_pages_v_blocks_hero" USING btree ("button_label");
  CREATE INDEX "_pages_v_blocks_hero_button_path_idx" ON "_pages_v_blocks_hero" USING btree ("button_path");
  CREATE INDEX "_pages_v_blocks_reels_field_order_idx" ON "_pages_v_blocks_reels_field" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_reels_field_parent_id_idx" ON "_pages_v_blocks_reels_field" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_reels_field_path_idx" ON "_pages_v_blocks_reels_field" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_reels_field_locale_idx" ON "_pages_v_blocks_reels_field" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_manifesto_order_idx" ON "_pages_v_blocks_manifesto" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_manifesto_parent_id_idx" ON "_pages_v_blocks_manifesto" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_manifesto_path_idx" ON "_pages_v_blocks_manifesto" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_manifesto_locale_idx" ON "_pages_v_blocks_manifesto" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_manifesto_title_idx" ON "_pages_v_blocks_manifesto" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_audience_checklist_items_order_idx" ON "_pages_v_blocks_audience_checklist_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_audience_checklist_items_parent_id_idx" ON "_pages_v_blocks_audience_checklist_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_audience_checklist_items_locale_idx" ON "_pages_v_blocks_audience_checklist_items" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_audience_checklist_items_text_idx" ON "_pages_v_blocks_audience_checklist_items" USING btree ("text");
  CREATE INDEX "_pages_v_blocks_audience_checklist_order_idx" ON "_pages_v_blocks_audience_checklist" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_audience_checklist_parent_id_idx" ON "_pages_v_blocks_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_audience_checklist_path_idx" ON "_pages_v_blocks_audience_checklist" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_audience_checklist_locale_idx" ON "_pages_v_blocks_audience_checklist" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_audience_checklist_title_idx" ON "_pages_v_blocks_audience_checklist" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_stats_row_items_order_idx" ON "_pages_v_blocks_stats_row_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_stats_row_items_parent_id_idx" ON "_pages_v_blocks_stats_row_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_stats_row_items_locale_idx" ON "_pages_v_blocks_stats_row_items" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_stats_row_items_value_idx" ON "_pages_v_blocks_stats_row_items" USING btree ("value");
  CREATE INDEX "_pages_v_blocks_stats_row_items_label_idx" ON "_pages_v_blocks_stats_row_items" USING btree ("label");
  CREATE INDEX "_pages_v_blocks_stats_row_order_idx" ON "_pages_v_blocks_stats_row" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_stats_row_parent_id_idx" ON "_pages_v_blocks_stats_row" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_stats_row_path_idx" ON "_pages_v_blocks_stats_row" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_stats_row_locale_idx" ON "_pages_v_blocks_stats_row" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_film_strip_order_idx" ON "_pages_v_blocks_film_strip" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_film_strip_parent_id_idx" ON "_pages_v_blocks_film_strip" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_film_strip_path_idx" ON "_pages_v_blocks_film_strip" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_film_strip_locale_idx" ON "_pages_v_blocks_film_strip" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_film_strip_caption_idx" ON "_pages_v_blocks_film_strip" USING btree ("caption");
  CREATE INDEX "_pages_v_blocks_episode_carousel_order_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_episode_carousel_parent_id_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_episode_carousel_path_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_episode_carousel_locale_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_episode_carousel_course_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("course_id");
  CREATE INDEX "_pages_v_blocks_episode_carousel_title_idx" ON "_pages_v_blocks_episode_carousel" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_column_list_items_order_idx" ON "_pages_v_blocks_column_list_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_column_list_items_parent_id_idx" ON "_pages_v_blocks_column_list_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_column_list_items_locale_idx" ON "_pages_v_blocks_column_list_items" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_column_list_items_text_idx" ON "_pages_v_blocks_column_list_items" USING btree ("text");
  CREATE INDEX "_pages_v_blocks_column_list_order_idx" ON "_pages_v_blocks_column_list" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_column_list_parent_id_idx" ON "_pages_v_blocks_column_list" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_column_list_path_idx" ON "_pages_v_blocks_column_list" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_column_list_locale_idx" ON "_pages_v_blocks_column_list" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_column_list_title_idx" ON "_pages_v_blocks_column_list" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_plans_order_idx" ON "_pages_v_blocks_plans" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_plans_parent_id_idx" ON "_pages_v_blocks_plans" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_plans_path_idx" ON "_pages_v_blocks_plans" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_plans_locale_idx" ON "_pages_v_blocks_plans" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_plans_course_idx" ON "_pages_v_blocks_plans" USING btree ("course_id");
  CREATE INDEX "_pages_v_blocks_chat_f_a_q_order_idx" ON "_pages_v_blocks_chat_f_a_q" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_chat_f_a_q_parent_id_idx" ON "_pages_v_blocks_chat_f_a_q" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_chat_f_a_q_path_idx" ON "_pages_v_blocks_chat_f_a_q" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_chat_f_a_q_locale_idx" ON "_pages_v_blocks_chat_f_a_q" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_chat_f_a_q_title_idx" ON "_pages_v_blocks_chat_f_a_q" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_order_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_parent_id_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_path_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_locale_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_title_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("title");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_button_label_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("button_label");
  CREATE INDEX "_pages_v_blocks_viewfinder_c_t_a_button_path_idx" ON "_pages_v_blocks_viewfinder_c_t_a" USING btree ("button_path");
  CREATE INDEX "_pages_v_blocks_rich_text_order_idx" ON "_pages_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_rich_text_parent_id_idx" ON "_pages_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_rich_text_path_idx" ON "_pages_v_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_rich_text_locale_idx" ON "_pages_v_blocks_rich_text" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_video_embed_order_idx" ON "_pages_v_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_video_embed_parent_id_idx" ON "_pages_v_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_video_embed_path_idx" ON "_pages_v_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_video_embed_locale_idx" ON "_pages_v_blocks_video_embed" USING btree ("_locale");
  CREATE INDEX "_pages_v_blocks_video_embed_video_idx" ON "_pages_v_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "_pages_v_blocks_video_embed_caption_idx" ON "_pages_v_blocks_video_embed" USING btree ("caption");
  CREATE INDEX "_pages_v_blocks_divider_order_idx" ON "_pages_v_blocks_divider" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_divider_parent_id_idx" ON "_pages_v_blocks_divider" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_divider_path_idx" ON "_pages_v_blocks_divider" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_divider_locale_idx" ON "_pages_v_blocks_divider" USING btree ("_locale");
  CREATE INDEX "_pages_v_version_available_locales_order_idx" ON "_pages_v_version_available_locales" USING btree ("order");
  CREATE INDEX "_pages_v_version_available_locales_parent_idx" ON "_pages_v_version_available_locales" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_available_locales_value_idx" ON "_pages_v_version_available_locales" USING btree ("value");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_key_idx" ON "_pages_v" USING btree ("version_key");
  CREATE INDEX "_pages_v_version_version_status_idx" ON "_pages_v" USING btree ("version_status");
  CREATE INDEX "_pages_v_version_version_published_at_idx" ON "_pages_v" USING btree ("version_published_at");
  CREATE INDEX "_pages_v_version_version_min_level_idx" ON "_pages_v" USING btree ("version_min_level");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_snapshot_idx" ON "_pages_v" USING btree ("snapshot");
  CREATE INDEX "_pages_v_published_locale_idx" ON "_pages_v" USING btree ("published_locale");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_version_version_title_idx" ON "_pages_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "_pages_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_pages_v_version_version_seo_title_idx" ON "_pages_v_locales" USING btree ("version_seo_title","_locale");
  CREATE UNIQUE INDEX "_pages_v_locales_locale_parent_id_unique" ON "_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_locales_parent_id_idx" ON "_pages_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_locale_idx" ON "_pages_v_rels" USING btree ("locale");
  CREATE INDEX "_pages_v_rels_reels_id_idx" ON "_pages_v_rels" USING btree ("reels_id","locale");
  CREATE INDEX "_pages_v_rels_media_id_idx" ON "_pages_v_rels" USING btree ("media_id","locale");
  CREATE INDEX "_pages_v_rels_plans_id_idx" ON "_pages_v_rels" USING btree ("plans_id","locale");
  CREATE INDEX "_pages_v_rels_faqs_id_idx" ON "_pages_v_rels" USING btree ("faqs_id","locale");
  CREATE INDEX "faqs_group_idx" ON "faqs" USING btree ("group");
  CREATE INDEX "faqs_sort_idx" ON "faqs" USING btree ("sort");
  CREATE INDEX "faqs_published_at_idx" ON "faqs" USING btree ("published_at");
  CREATE INDEX "faqs_min_level_idx" ON "faqs" USING btree ("min_level");
  CREATE INDEX "faqs_updated_at_idx" ON "faqs" USING btree ("updated_at");
  CREATE INDEX "faqs_created_at_idx" ON "faqs" USING btree ("created_at");
  CREATE INDEX "faqs__status_idx" ON "faqs" USING btree ("_status");
  CREATE INDEX "faqs_question_idx" ON "faqs_locales" USING btree ("question","_locale");
  CREATE UNIQUE INDEX "faqs_locales_locale_parent_id_unique" ON "faqs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "faqs_locales_parent_id_idx" ON "faqs_locales" USING btree ("_parent_id");
  CREATE INDEX "_faqs_v_parent_idx" ON "_faqs_v" USING btree ("parent_id");
  CREATE INDEX "_faqs_v_version_version_group_idx" ON "_faqs_v" USING btree ("version_group");
  CREATE INDEX "_faqs_v_version_version_sort_idx" ON "_faqs_v" USING btree ("version_sort");
  CREATE INDEX "_faqs_v_version_version_published_at_idx" ON "_faqs_v" USING btree ("version_published_at");
  CREATE INDEX "_faqs_v_version_version_min_level_idx" ON "_faqs_v" USING btree ("version_min_level");
  CREATE INDEX "_faqs_v_version_version_updated_at_idx" ON "_faqs_v" USING btree ("version_updated_at");
  CREATE INDEX "_faqs_v_version_version_created_at_idx" ON "_faqs_v" USING btree ("version_created_at");
  CREATE INDEX "_faqs_v_version_version__status_idx" ON "_faqs_v" USING btree ("version__status");
  CREATE INDEX "_faqs_v_created_at_idx" ON "_faqs_v" USING btree ("created_at");
  CREATE INDEX "_faqs_v_updated_at_idx" ON "_faqs_v" USING btree ("updated_at");
  CREATE INDEX "_faqs_v_snapshot_idx" ON "_faqs_v" USING btree ("snapshot");
  CREATE INDEX "_faqs_v_published_locale_idx" ON "_faqs_v" USING btree ("published_locale");
  CREATE INDEX "_faqs_v_latest_idx" ON "_faqs_v" USING btree ("latest");
  CREATE INDEX "_faqs_v_version_version_question_idx" ON "_faqs_v_locales" USING btree ("version_question","_locale");
  CREATE UNIQUE INDEX "_faqs_v_locales_locale_parent_id_unique" ON "_faqs_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_faqs_v_locales_parent_id_idx" ON "_faqs_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "redirects_from_path_idx" ON "redirects" USING btree ("from_path");
  CREATE INDEX "redirects_to_path_idx" ON "redirects" USING btree ("to_path");
  CREATE INDEX "redirects_locale_idx" ON "redirects" USING btree ("locale");
  CREATE INDEX "redirects_status_idx" ON "redirects" USING btree ("status");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "reels_platform_idx" ON "reels" USING btree ("platform");
  CREATE INDEX "reels_kind_idx" ON "reels" USING btree ("kind");
  CREATE INDEX "reels_poster_idx" ON "reels" USING btree ("poster_id");
  CREATE INDEX "reels_video_idx" ON "reels" USING btree ("video_id");
  CREATE INDEX "reels_url_idx" ON "reels" USING btree ("url");
  CREATE INDEX "reels_views_idx" ON "reels" USING btree ("views");
  CREATE INDEX "reels_likes_idx" ON "reels" USING btree ("likes");
  CREATE INDEX "reels_sort_idx" ON "reels" USING btree ("sort");
  CREATE INDEX "reels_is_featured_idx" ON "reels" USING btree ("is_featured");
  CREATE INDEX "reels_published_at_idx" ON "reels" USING btree ("published_at");
  CREATE INDEX "reels_min_level_idx" ON "reels" USING btree ("min_level");
  CREATE INDEX "reels_updated_at_idx" ON "reels" USING btree ("updated_at");
  CREATE INDEX "reels_created_at_idx" ON "reels" USING btree ("created_at");
  CREATE INDEX "reels__status_idx" ON "reels" USING btree ("_status");
  CREATE INDEX "reels_title_idx" ON "reels_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "reels_locales_locale_parent_id_unique" ON "reels_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "reels_locales_parent_id_idx" ON "reels_locales" USING btree ("_parent_id");
  CREATE INDEX "reels_rels_order_idx" ON "reels_rels" USING btree ("order");
  CREATE INDEX "reels_rels_parent_idx" ON "reels_rels" USING btree ("parent_id");
  CREATE INDEX "reels_rels_path_idx" ON "reels_rels" USING btree ("path");
  CREATE INDEX "reels_rels_posts_id_idx" ON "reels_rels" USING btree ("posts_id");
  CREATE INDEX "reels_rels_tracks_id_idx" ON "reels_rels" USING btree ("tracks_id");
  CREATE INDEX "reels_rels_events_id_idx" ON "reels_rels" USING btree ("events_id");
  CREATE INDEX "reels_rels_courses_id_idx" ON "reels_rels" USING btree ("courses_id");
  CREATE INDEX "reels_rels_fan_uploads_id_idx" ON "reels_rels" USING btree ("fan_uploads_id");
  CREATE INDEX "_reels_v_parent_idx" ON "_reels_v" USING btree ("parent_id");
  CREATE INDEX "_reels_v_version_version_platform_idx" ON "_reels_v" USING btree ("version_platform");
  CREATE INDEX "_reels_v_version_version_kind_idx" ON "_reels_v" USING btree ("version_kind");
  CREATE INDEX "_reels_v_version_version_poster_idx" ON "_reels_v" USING btree ("version_poster_id");
  CREATE INDEX "_reels_v_version_version_video_idx" ON "_reels_v" USING btree ("version_video_id");
  CREATE INDEX "_reels_v_version_version_url_idx" ON "_reels_v" USING btree ("version_url");
  CREATE INDEX "_reels_v_version_version_views_idx" ON "_reels_v" USING btree ("version_views");
  CREATE INDEX "_reels_v_version_version_likes_idx" ON "_reels_v" USING btree ("version_likes");
  CREATE INDEX "_reels_v_version_version_sort_idx" ON "_reels_v" USING btree ("version_sort");
  CREATE INDEX "_reels_v_version_version_is_featured_idx" ON "_reels_v" USING btree ("version_is_featured");
  CREATE INDEX "_reels_v_version_version_published_at_idx" ON "_reels_v" USING btree ("version_published_at");
  CREATE INDEX "_reels_v_version_version_min_level_idx" ON "_reels_v" USING btree ("version_min_level");
  CREATE INDEX "_reels_v_version_version_updated_at_idx" ON "_reels_v" USING btree ("version_updated_at");
  CREATE INDEX "_reels_v_version_version_created_at_idx" ON "_reels_v" USING btree ("version_created_at");
  CREATE INDEX "_reels_v_version_version__status_idx" ON "_reels_v" USING btree ("version__status");
  CREATE INDEX "_reels_v_created_at_idx" ON "_reels_v" USING btree ("created_at");
  CREATE INDEX "_reels_v_updated_at_idx" ON "_reels_v" USING btree ("updated_at");
  CREATE INDEX "_reels_v_snapshot_idx" ON "_reels_v" USING btree ("snapshot");
  CREATE INDEX "_reels_v_published_locale_idx" ON "_reels_v" USING btree ("published_locale");
  CREATE INDEX "_reels_v_latest_idx" ON "_reels_v" USING btree ("latest");
  CREATE INDEX "_reels_v_version_version_title_idx" ON "_reels_v_locales" USING btree ("version_title","_locale");
  CREATE UNIQUE INDEX "_reels_v_locales_locale_parent_id_unique" ON "_reels_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_reels_v_locales_parent_id_idx" ON "_reels_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_reels_v_rels_order_idx" ON "_reels_v_rels" USING btree ("order");
  CREATE INDEX "_reels_v_rels_parent_idx" ON "_reels_v_rels" USING btree ("parent_id");
  CREATE INDEX "_reels_v_rels_path_idx" ON "_reels_v_rels" USING btree ("path");
  CREATE INDEX "_reels_v_rels_posts_id_idx" ON "_reels_v_rels" USING btree ("posts_id");
  CREATE INDEX "_reels_v_rels_tracks_id_idx" ON "_reels_v_rels" USING btree ("tracks_id");
  CREATE INDEX "_reels_v_rels_events_id_idx" ON "_reels_v_rels" USING btree ("events_id");
  CREATE INDEX "_reels_v_rels_courses_id_idx" ON "_reels_v_rels" USING btree ("courses_id");
  CREATE INDEX "_reels_v_rels_fan_uploads_id_idx" ON "_reels_v_rels" USING btree ("fan_uploads_id");
  CREATE INDEX "courses_episodes_lessons_order_idx" ON "courses_episodes_lessons" USING btree ("_order");
  CREATE INDEX "courses_episodes_lessons_parent_id_idx" ON "courses_episodes_lessons" USING btree ("_parent_id");
  CREATE INDEX "courses_episodes_lessons_duration_idx" ON "courses_episodes_lessons" USING btree ("duration");
  CREATE INDEX "courses_episodes_lessons_title_idx" ON "courses_episodes_lessons_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "courses_episodes_lessons_locales_locale_parent_id_unique" ON "courses_episodes_lessons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_episodes_lessons_locales_parent_id_idx" ON "courses_episodes_lessons_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_episodes_order_idx" ON "courses_episodes" USING btree ("_order");
  CREATE INDEX "courses_episodes_parent_id_idx" ON "courses_episodes" USING btree ("_parent_id");
  CREATE INDEX "courses_episodes_number_idx" ON "courses_episodes" USING btree ("number");
  CREATE INDEX "courses_episodes_release_date_idx" ON "courses_episodes" USING btree ("release_date");
  CREATE INDEX "courses_episodes_cover_idx" ON "courses_episodes" USING btree ("cover_id");
  CREATE INDEX "courses_episodes_is_free_preview_idx" ON "courses_episodes" USING btree ("is_free_preview");
  CREATE INDEX "courses_episodes_title_idx" ON "courses_episodes_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "courses_episodes_locales_locale_parent_id_unique" ON "courses_episodes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_episodes_locales_parent_id_idx" ON "courses_episodes_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_stats_order_idx" ON "courses_stats" USING btree ("_order");
  CREATE INDEX "courses_stats_parent_id_idx" ON "courses_stats" USING btree ("_parent_id");
  CREATE INDEX "courses_stats_value_idx" ON "courses_stats" USING btree ("value");
  CREATE INDEX "courses_stats_label_idx" ON "courses_stats_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "courses_stats_locales_locale_parent_id_unique" ON "courses_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_stats_locales_parent_id_idx" ON "courses_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_audience_checklist_order_idx" ON "courses_audience_checklist" USING btree ("_order");
  CREATE INDEX "courses_audience_checklist_parent_id_idx" ON "courses_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "courses_audience_checklist_text_idx" ON "courses_audience_checklist_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "courses_audience_checklist_locales_locale_parent_id_unique" ON "courses_audience_checklist_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_audience_checklist_locales_parent_id_idx" ON "courses_audience_checklist_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_outcomes_order_idx" ON "courses_outcomes" USING btree ("_order");
  CREATE INDEX "courses_outcomes_parent_id_idx" ON "courses_outcomes" USING btree ("_parent_id");
  CREATE INDEX "courses_outcomes_text_idx" ON "courses_outcomes_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "courses_outcomes_locales_locale_parent_id_unique" ON "courses_outcomes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_outcomes_locales_parent_id_idx" ON "courses_outcomes_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_testimonials_order_idx" ON "courses_testimonials" USING btree ("_order");
  CREATE INDEX "courses_testimonials_parent_id_idx" ON "courses_testimonials" USING btree ("_parent_id");
  CREATE INDEX "courses_testimonials_photo_idx" ON "courses_testimonials" USING btree ("photo_id");
  CREATE INDEX "courses_testimonials_name_idx" ON "courses_testimonials_locales" USING btree ("name","_locale");
  CREATE UNIQUE INDEX "courses_testimonials_locales_locale_parent_id_unique" ON "courses_testimonials_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_testimonials_locales_parent_id_idx" ON "courses_testimonials_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_features_order_idx" ON "courses_tariffs_features" USING btree ("_order");
  CREATE INDEX "courses_tariffs_features_parent_id_idx" ON "courses_tariffs_features" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_features_included_idx" ON "courses_tariffs_features" USING btree ("included");
  CREATE INDEX "courses_tariffs_features_text_idx" ON "courses_tariffs_features_locales" USING btree ("text","_locale");
  CREATE INDEX "courses_tariffs_features_tooltip_idx" ON "courses_tariffs_features_locales" USING btree ("tooltip","_locale");
  CREATE UNIQUE INDEX "courses_tariffs_features_locales_locale_parent_id_unique" ON "courses_tariffs_features_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_tariffs_features_locales_parent_id_idx" ON "courses_tariffs_features_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_prices_order_idx" ON "courses_tariffs_prices" USING btree ("_order");
  CREATE INDEX "courses_tariffs_prices_parent_id_idx" ON "courses_tariffs_prices" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_prices_currency_idx" ON "courses_tariffs_prices" USING btree ("currency");
  CREATE INDEX "courses_tariffs_prices_amount_idx" ON "courses_tariffs_prices" USING btree ("amount");
  CREATE INDEX "courses_tariffs_prices_vip_amount_idx" ON "courses_tariffs_prices" USING btree ("vip_amount");
  CREATE INDEX "courses_tariffs_installment_prices_order_idx" ON "courses_tariffs_installment_prices" USING btree ("_order");
  CREATE INDEX "courses_tariffs_installment_prices_parent_id_idx" ON "courses_tariffs_installment_prices" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_installment_prices_currency_idx" ON "courses_tariffs_installment_prices" USING btree ("currency");
  CREATE INDEX "courses_tariffs_installment_prices_amount_idx" ON "courses_tariffs_installment_prices" USING btree ("amount");
  CREATE INDEX "courses_tariffs_order_idx" ON "courses_tariffs" USING btree ("_order");
  CREATE INDEX "courses_tariffs_parent_id_idx" ON "courses_tariffs" USING btree ("_parent_id");
  CREATE INDEX "courses_tariffs_photo_idx" ON "courses_tariffs" USING btree ("photo_id");
  CREATE INDEX "courses_tariffs_style_idx" ON "courses_tariffs" USING btree ("style");
  CREATE INDEX "courses_tariffs_installment_installment_months_idx" ON "courses_tariffs" USING btree ("installment_months");
  CREATE INDEX "courses_tariffs_seats_total_idx" ON "courses_tariffs" USING btree ("seats_total");
  CREATE INDEX "courses_tariffs_seats_left_idx" ON "courses_tariffs" USING btree ("seats_left");
  CREATE INDEX "courses_tariffs_status_idx" ON "courses_tariffs" USING btree ("status");
  CREATE INDEX "courses_tariffs_access_after_season_months_idx" ON "courses_tariffs" USING btree ("access_after_season_months");
  CREATE INDEX "courses_tariffs_name_idx" ON "courses_tariffs_locales" USING btree ("name","_locale");
  CREATE UNIQUE INDEX "courses_tariffs_locales_locale_parent_id_unique" ON "courses_tariffs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_tariffs_locales_parent_id_idx" ON "courses_tariffs_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_annotations_order_idx" ON "courses_annotations" USING btree ("_order");
  CREATE INDEX "courses_annotations_parent_id_idx" ON "courses_annotations" USING btree ("_parent_id");
  CREATE INDEX "courses_annotations_x_idx" ON "courses_annotations" USING btree ("x");
  CREATE INDEX "courses_annotations_y_idx" ON "courses_annotations" USING btree ("y");
  CREATE INDEX "courses_annotations_anchor_idx" ON "courses_annotations" USING btree ("anchor");
  CREATE INDEX "courses_annotations_text_idx" ON "courses_annotations_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "courses_annotations_locales_locale_parent_id_unique" ON "courses_annotations_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_annotations_locales_parent_id_idx" ON "courses_annotations_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_hero_order_idx" ON "courses_blocks_hero" USING btree ("_order");
  CREATE INDEX "courses_blocks_hero_parent_id_idx" ON "courses_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_hero_path_idx" ON "courses_blocks_hero" USING btree ("_path");
  CREATE INDEX "courses_blocks_hero_locale_idx" ON "courses_blocks_hero" USING btree ("_locale");
  CREATE INDEX "courses_blocks_hero_title_idx" ON "courses_blocks_hero" USING btree ("title");
  CREATE INDEX "courses_blocks_hero_image_idx" ON "courses_blocks_hero" USING btree ("image_id");
  CREATE INDEX "courses_blocks_hero_button_label_idx" ON "courses_blocks_hero" USING btree ("button_label");
  CREATE INDEX "courses_blocks_hero_button_path_idx" ON "courses_blocks_hero" USING btree ("button_path");
  CREATE INDEX "courses_blocks_reels_field_order_idx" ON "courses_blocks_reels_field" USING btree ("_order");
  CREATE INDEX "courses_blocks_reels_field_parent_id_idx" ON "courses_blocks_reels_field" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_reels_field_path_idx" ON "courses_blocks_reels_field" USING btree ("_path");
  CREATE INDEX "courses_blocks_reels_field_locale_idx" ON "courses_blocks_reels_field" USING btree ("_locale");
  CREATE INDEX "courses_blocks_manifesto_order_idx" ON "courses_blocks_manifesto" USING btree ("_order");
  CREATE INDEX "courses_blocks_manifesto_parent_id_idx" ON "courses_blocks_manifesto" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_manifesto_path_idx" ON "courses_blocks_manifesto" USING btree ("_path");
  CREATE INDEX "courses_blocks_manifesto_locale_idx" ON "courses_blocks_manifesto" USING btree ("_locale");
  CREATE INDEX "courses_blocks_manifesto_title_idx" ON "courses_blocks_manifesto" USING btree ("title");
  CREATE INDEX "courses_blocks_audience_checklist_items_order_idx" ON "courses_blocks_audience_checklist_items" USING btree ("_order");
  CREATE INDEX "courses_blocks_audience_checklist_items_parent_id_idx" ON "courses_blocks_audience_checklist_items" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_audience_checklist_items_locale_idx" ON "courses_blocks_audience_checklist_items" USING btree ("_locale");
  CREATE INDEX "courses_blocks_audience_checklist_items_text_idx" ON "courses_blocks_audience_checklist_items" USING btree ("text");
  CREATE INDEX "courses_blocks_audience_checklist_order_idx" ON "courses_blocks_audience_checklist" USING btree ("_order");
  CREATE INDEX "courses_blocks_audience_checklist_parent_id_idx" ON "courses_blocks_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_audience_checklist_path_idx" ON "courses_blocks_audience_checklist" USING btree ("_path");
  CREATE INDEX "courses_blocks_audience_checklist_locale_idx" ON "courses_blocks_audience_checklist" USING btree ("_locale");
  CREATE INDEX "courses_blocks_audience_checklist_title_idx" ON "courses_blocks_audience_checklist" USING btree ("title");
  CREATE INDEX "courses_blocks_stats_row_items_order_idx" ON "courses_blocks_stats_row_items" USING btree ("_order");
  CREATE INDEX "courses_blocks_stats_row_items_parent_id_idx" ON "courses_blocks_stats_row_items" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_stats_row_items_locale_idx" ON "courses_blocks_stats_row_items" USING btree ("_locale");
  CREATE INDEX "courses_blocks_stats_row_items_value_idx" ON "courses_blocks_stats_row_items" USING btree ("value");
  CREATE INDEX "courses_blocks_stats_row_items_label_idx" ON "courses_blocks_stats_row_items" USING btree ("label");
  CREATE INDEX "courses_blocks_stats_row_order_idx" ON "courses_blocks_stats_row" USING btree ("_order");
  CREATE INDEX "courses_blocks_stats_row_parent_id_idx" ON "courses_blocks_stats_row" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_stats_row_path_idx" ON "courses_blocks_stats_row" USING btree ("_path");
  CREATE INDEX "courses_blocks_stats_row_locale_idx" ON "courses_blocks_stats_row" USING btree ("_locale");
  CREATE INDEX "courses_blocks_film_strip_order_idx" ON "courses_blocks_film_strip" USING btree ("_order");
  CREATE INDEX "courses_blocks_film_strip_parent_id_idx" ON "courses_blocks_film_strip" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_film_strip_path_idx" ON "courses_blocks_film_strip" USING btree ("_path");
  CREATE INDEX "courses_blocks_film_strip_locale_idx" ON "courses_blocks_film_strip" USING btree ("_locale");
  CREATE INDEX "courses_blocks_film_strip_caption_idx" ON "courses_blocks_film_strip" USING btree ("caption");
  CREATE INDEX "courses_blocks_episode_carousel_order_idx" ON "courses_blocks_episode_carousel" USING btree ("_order");
  CREATE INDEX "courses_blocks_episode_carousel_parent_id_idx" ON "courses_blocks_episode_carousel" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_episode_carousel_path_idx" ON "courses_blocks_episode_carousel" USING btree ("_path");
  CREATE INDEX "courses_blocks_episode_carousel_locale_idx" ON "courses_blocks_episode_carousel" USING btree ("_locale");
  CREATE INDEX "courses_blocks_episode_carousel_course_idx" ON "courses_blocks_episode_carousel" USING btree ("course_id");
  CREATE INDEX "courses_blocks_episode_carousel_title_idx" ON "courses_blocks_episode_carousel" USING btree ("title");
  CREATE INDEX "courses_blocks_column_list_items_order_idx" ON "courses_blocks_column_list_items" USING btree ("_order");
  CREATE INDEX "courses_blocks_column_list_items_parent_id_idx" ON "courses_blocks_column_list_items" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_column_list_items_locale_idx" ON "courses_blocks_column_list_items" USING btree ("_locale");
  CREATE INDEX "courses_blocks_column_list_items_text_idx" ON "courses_blocks_column_list_items" USING btree ("text");
  CREATE INDEX "courses_blocks_column_list_order_idx" ON "courses_blocks_column_list" USING btree ("_order");
  CREATE INDEX "courses_blocks_column_list_parent_id_idx" ON "courses_blocks_column_list" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_column_list_path_idx" ON "courses_blocks_column_list" USING btree ("_path");
  CREATE INDEX "courses_blocks_column_list_locale_idx" ON "courses_blocks_column_list" USING btree ("_locale");
  CREATE INDEX "courses_blocks_column_list_title_idx" ON "courses_blocks_column_list" USING btree ("title");
  CREATE INDEX "courses_blocks_plans_order_idx" ON "courses_blocks_plans" USING btree ("_order");
  CREATE INDEX "courses_blocks_plans_parent_id_idx" ON "courses_blocks_plans" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_plans_path_idx" ON "courses_blocks_plans" USING btree ("_path");
  CREATE INDEX "courses_blocks_plans_locale_idx" ON "courses_blocks_plans" USING btree ("_locale");
  CREATE INDEX "courses_blocks_plans_course_idx" ON "courses_blocks_plans" USING btree ("course_id");
  CREATE INDEX "courses_blocks_chat_f_a_q_order_idx" ON "courses_blocks_chat_f_a_q" USING btree ("_order");
  CREATE INDEX "courses_blocks_chat_f_a_q_parent_id_idx" ON "courses_blocks_chat_f_a_q" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_chat_f_a_q_path_idx" ON "courses_blocks_chat_f_a_q" USING btree ("_path");
  CREATE INDEX "courses_blocks_chat_f_a_q_locale_idx" ON "courses_blocks_chat_f_a_q" USING btree ("_locale");
  CREATE INDEX "courses_blocks_chat_f_a_q_title_idx" ON "courses_blocks_chat_f_a_q" USING btree ("title");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_order_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("_order");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_parent_id_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_path_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("_path");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_locale_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("_locale");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_title_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("title");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_button_label_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("button_label");
  CREATE INDEX "courses_blocks_viewfinder_c_t_a_button_path_idx" ON "courses_blocks_viewfinder_c_t_a" USING btree ("button_path");
  CREATE INDEX "courses_blocks_rich_text_order_idx" ON "courses_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "courses_blocks_rich_text_parent_id_idx" ON "courses_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_rich_text_path_idx" ON "courses_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "courses_blocks_rich_text_locale_idx" ON "courses_blocks_rich_text" USING btree ("_locale");
  CREATE INDEX "courses_blocks_video_embed_order_idx" ON "courses_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "courses_blocks_video_embed_parent_id_idx" ON "courses_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_video_embed_path_idx" ON "courses_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "courses_blocks_video_embed_locale_idx" ON "courses_blocks_video_embed" USING btree ("_locale");
  CREATE INDEX "courses_blocks_video_embed_video_idx" ON "courses_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "courses_blocks_video_embed_caption_idx" ON "courses_blocks_video_embed" USING btree ("caption");
  CREATE INDEX "courses_blocks_divider_order_idx" ON "courses_blocks_divider" USING btree ("_order");
  CREATE INDEX "courses_blocks_divider_parent_id_idx" ON "courses_blocks_divider" USING btree ("_parent_id");
  CREATE INDEX "courses_blocks_divider_path_idx" ON "courses_blocks_divider" USING btree ("_path");
  CREATE INDEX "courses_blocks_divider_locale_idx" ON "courses_blocks_divider" USING btree ("_locale");
  CREATE INDEX "courses_cover_idx" ON "courses" USING btree ("cover_id");
  CREATE INDEX "courses_level_idx" ON "courses" USING btree ("level");
  CREATE INDEX "courses_status_idx" ON "courses" USING btree ("status");
  CREATE INDEX "courses_instructor_instructor_user_idx" ON "courses" USING btree ("instructor_user_id");
  CREATE INDEX "courses_schedule_schedule_start_date_idx" ON "courses" USING btree ("schedule_start_date");
  CREATE INDEX "courses_schedule_schedule_end_date_idx" ON "courses" USING btree ("schedule_end_date");
  CREATE INDEX "courses_external_checkout_url_idx" ON "courses" USING btree ("external_checkout_url");
  CREATE INDEX "courses_native_checkout_enabled_idx" ON "courses" USING btree ("native_checkout_enabled");
  CREATE INDEX "courses_min_level_discount_idx" ON "courses" USING btree ("min_level_discount");
  CREATE INDEX "courses_order_idx" ON "courses" USING btree ("order");
  CREATE INDEX "courses_published_at_idx" ON "courses" USING btree ("published_at");
  CREATE INDEX "courses_min_level_idx" ON "courses" USING btree ("min_level");
  CREATE INDEX "courses_updated_at_idx" ON "courses" USING btree ("updated_at");
  CREATE INDEX "courses_created_at_idx" ON "courses" USING btree ("created_at");
  CREATE INDEX "courses__status_idx" ON "courses" USING btree ("_status");
  CREATE INDEX "courses_title_idx" ON "courses_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "courses_slug_idx" ON "courses_locales" USING btree ("slug","_locale");
  CREATE INDEX "courses_promise_idx" ON "courses_locales" USING btree ("promise","_locale");
  CREATE INDEX "courses_duration_label_idx" ON "courses_locales" USING btree ("duration_label","_locale");
  CREATE INDEX "courses_instructor_instructor_name_idx" ON "courses_locales" USING btree ("instructor_name","_locale");
  CREATE INDEX "courses_schedule_schedule_label_idx" ON "courses_locales" USING btree ("schedule_label","_locale");
  CREATE UNIQUE INDEX "courses_locales_locale_parent_id_unique" ON "courses_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_locales_parent_id_idx" ON "courses_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_rels_order_idx" ON "courses_rels" USING btree ("order");
  CREATE INDEX "courses_rels_parent_idx" ON "courses_rels" USING btree ("parent_id");
  CREATE INDEX "courses_rels_path_idx" ON "courses_rels" USING btree ("path");
  CREATE INDEX "courses_rels_locale_idx" ON "courses_rels" USING btree ("locale");
  CREATE INDEX "courses_rels_faqs_id_idx" ON "courses_rels" USING btree ("faqs_id","locale");
  CREATE INDEX "courses_rels_reels_id_idx" ON "courses_rels" USING btree ("reels_id","locale");
  CREATE INDEX "courses_rels_media_id_idx" ON "courses_rels" USING btree ("media_id","locale");
  CREATE INDEX "courses_rels_plans_id_idx" ON "courses_rels" USING btree ("plans_id","locale");
  CREATE INDEX "_courses_v_version_episodes_lessons_order_idx" ON "_courses_v_version_episodes_lessons" USING btree ("_order");
  CREATE INDEX "_courses_v_version_episodes_lessons_parent_id_idx" ON "_courses_v_version_episodes_lessons" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_episodes_lessons_duration_idx" ON "_courses_v_version_episodes_lessons" USING btree ("duration");
  CREATE INDEX "_courses_v_version_episodes_lessons_title_idx" ON "_courses_v_version_episodes_lessons_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_episodes_lessons_locales_locale_parent_id" ON "_courses_v_version_episodes_lessons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_episodes_lessons_locales_parent_id_idx" ON "_courses_v_version_episodes_lessons_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_episodes_order_idx" ON "_courses_v_version_episodes" USING btree ("_order");
  CREATE INDEX "_courses_v_version_episodes_parent_id_idx" ON "_courses_v_version_episodes" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_episodes_number_idx" ON "_courses_v_version_episodes" USING btree ("number");
  CREATE INDEX "_courses_v_version_episodes_release_date_idx" ON "_courses_v_version_episodes" USING btree ("release_date");
  CREATE INDEX "_courses_v_version_episodes_cover_idx" ON "_courses_v_version_episodes" USING btree ("cover_id");
  CREATE INDEX "_courses_v_version_episodes_is_free_preview_idx" ON "_courses_v_version_episodes" USING btree ("is_free_preview");
  CREATE INDEX "_courses_v_version_episodes_title_idx" ON "_courses_v_version_episodes_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_episodes_locales_locale_parent_id_unique" ON "_courses_v_version_episodes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_episodes_locales_parent_id_idx" ON "_courses_v_version_episodes_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_stats_order_idx" ON "_courses_v_version_stats" USING btree ("_order");
  CREATE INDEX "_courses_v_version_stats_parent_id_idx" ON "_courses_v_version_stats" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_stats_value_idx" ON "_courses_v_version_stats" USING btree ("value");
  CREATE INDEX "_courses_v_version_stats_label_idx" ON "_courses_v_version_stats_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_stats_locales_locale_parent_id_unique" ON "_courses_v_version_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_stats_locales_parent_id_idx" ON "_courses_v_version_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_audience_checklist_order_idx" ON "_courses_v_version_audience_checklist" USING btree ("_order");
  CREATE INDEX "_courses_v_version_audience_checklist_parent_id_idx" ON "_courses_v_version_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_audience_checklist_text_idx" ON "_courses_v_version_audience_checklist_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_audience_checklist_locales_locale_parent_" ON "_courses_v_version_audience_checklist_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_audience_checklist_locales_parent_id_idx" ON "_courses_v_version_audience_checklist_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_outcomes_order_idx" ON "_courses_v_version_outcomes" USING btree ("_order");
  CREATE INDEX "_courses_v_version_outcomes_parent_id_idx" ON "_courses_v_version_outcomes" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_outcomes_text_idx" ON "_courses_v_version_outcomes_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_outcomes_locales_locale_parent_id_unique" ON "_courses_v_version_outcomes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_outcomes_locales_parent_id_idx" ON "_courses_v_version_outcomes_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_testimonials_order_idx" ON "_courses_v_version_testimonials" USING btree ("_order");
  CREATE INDEX "_courses_v_version_testimonials_parent_id_idx" ON "_courses_v_version_testimonials" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_testimonials_photo_idx" ON "_courses_v_version_testimonials" USING btree ("photo_id");
  CREATE INDEX "_courses_v_version_testimonials_name_idx" ON "_courses_v_version_testimonials_locales" USING btree ("name","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_testimonials_locales_locale_parent_id_uni" ON "_courses_v_version_testimonials_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_testimonials_locales_parent_id_idx" ON "_courses_v_version_testimonials_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_features_order_idx" ON "_courses_v_version_tariffs_features" USING btree ("_order");
  CREATE INDEX "_courses_v_version_tariffs_features_parent_id_idx" ON "_courses_v_version_tariffs_features" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_features_included_idx" ON "_courses_v_version_tariffs_features" USING btree ("included");
  CREATE INDEX "_courses_v_version_tariffs_features_text_idx" ON "_courses_v_version_tariffs_features_locales" USING btree ("text","_locale");
  CREATE INDEX "_courses_v_version_tariffs_features_tooltip_idx" ON "_courses_v_version_tariffs_features_locales" USING btree ("tooltip","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_tariffs_features_locales_locale_parent_id" ON "_courses_v_version_tariffs_features_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_features_locales_parent_id_idx" ON "_courses_v_version_tariffs_features_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_prices_order_idx" ON "_courses_v_version_tariffs_prices" USING btree ("_order");
  CREATE INDEX "_courses_v_version_tariffs_prices_parent_id_idx" ON "_courses_v_version_tariffs_prices" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_prices_currency_idx" ON "_courses_v_version_tariffs_prices" USING btree ("currency");
  CREATE INDEX "_courses_v_version_tariffs_prices_amount_idx" ON "_courses_v_version_tariffs_prices" USING btree ("amount");
  CREATE INDEX "_courses_v_version_tariffs_prices_vip_amount_idx" ON "_courses_v_version_tariffs_prices" USING btree ("vip_amount");
  CREATE INDEX "_courses_v_version_tariffs_installment_prices_order_idx" ON "_courses_v_version_tariffs_installment_prices" USING btree ("_order");
  CREATE INDEX "_courses_v_version_tariffs_installment_prices_parent_id_idx" ON "_courses_v_version_tariffs_installment_prices" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_installment_prices_currency_idx" ON "_courses_v_version_tariffs_installment_prices" USING btree ("currency");
  CREATE INDEX "_courses_v_version_tariffs_installment_prices_amount_idx" ON "_courses_v_version_tariffs_installment_prices" USING btree ("amount");
  CREATE INDEX "_courses_v_version_tariffs_order_idx" ON "_courses_v_version_tariffs" USING btree ("_order");
  CREATE INDEX "_courses_v_version_tariffs_parent_id_idx" ON "_courses_v_version_tariffs" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_photo_idx" ON "_courses_v_version_tariffs" USING btree ("photo_id");
  CREATE INDEX "_courses_v_version_tariffs_style_idx" ON "_courses_v_version_tariffs" USING btree ("style");
  CREATE INDEX "_courses_v_version_tariffs_installment_installment_month_idx" ON "_courses_v_version_tariffs" USING btree ("installment_months");
  CREATE INDEX "_courses_v_version_tariffs_seats_total_idx" ON "_courses_v_version_tariffs" USING btree ("seats_total");
  CREATE INDEX "_courses_v_version_tariffs_seats_left_idx" ON "_courses_v_version_tariffs" USING btree ("seats_left");
  CREATE INDEX "_courses_v_version_tariffs_status_idx" ON "_courses_v_version_tariffs" USING btree ("status");
  CREATE INDEX "_courses_v_version_tariffs_access_after_season_months_idx" ON "_courses_v_version_tariffs" USING btree ("access_after_season_months");
  CREATE INDEX "_courses_v_version_tariffs_name_idx" ON "_courses_v_version_tariffs_locales" USING btree ("name","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_tariffs_locales_locale_parent_id_unique" ON "_courses_v_version_tariffs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_tariffs_locales_parent_id_idx" ON "_courses_v_version_tariffs_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_annotations_order_idx" ON "_courses_v_version_annotations" USING btree ("_order");
  CREATE INDEX "_courses_v_version_annotations_parent_id_idx" ON "_courses_v_version_annotations" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_version_annotations_x_idx" ON "_courses_v_version_annotations" USING btree ("x");
  CREATE INDEX "_courses_v_version_annotations_y_idx" ON "_courses_v_version_annotations" USING btree ("y");
  CREATE INDEX "_courses_v_version_annotations_anchor_idx" ON "_courses_v_version_annotations" USING btree ("anchor");
  CREATE INDEX "_courses_v_version_annotations_text_idx" ON "_courses_v_version_annotations_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "_courses_v_version_annotations_locales_locale_parent_id_uniq" ON "_courses_v_version_annotations_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_version_annotations_locales_parent_id_idx" ON "_courses_v_version_annotations_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_hero_order_idx" ON "_courses_v_blocks_hero" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_hero_parent_id_idx" ON "_courses_v_blocks_hero" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_hero_path_idx" ON "_courses_v_blocks_hero" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_hero_locale_idx" ON "_courses_v_blocks_hero" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_hero_title_idx" ON "_courses_v_blocks_hero" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_hero_image_idx" ON "_courses_v_blocks_hero" USING btree ("image_id");
  CREATE INDEX "_courses_v_blocks_hero_button_label_idx" ON "_courses_v_blocks_hero" USING btree ("button_label");
  CREATE INDEX "_courses_v_blocks_hero_button_path_idx" ON "_courses_v_blocks_hero" USING btree ("button_path");
  CREATE INDEX "_courses_v_blocks_reels_field_order_idx" ON "_courses_v_blocks_reels_field" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_reels_field_parent_id_idx" ON "_courses_v_blocks_reels_field" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_reels_field_path_idx" ON "_courses_v_blocks_reels_field" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_reels_field_locale_idx" ON "_courses_v_blocks_reels_field" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_manifesto_order_idx" ON "_courses_v_blocks_manifesto" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_manifesto_parent_id_idx" ON "_courses_v_blocks_manifesto" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_manifesto_path_idx" ON "_courses_v_blocks_manifesto" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_manifesto_locale_idx" ON "_courses_v_blocks_manifesto" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_manifesto_title_idx" ON "_courses_v_blocks_manifesto" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_audience_checklist_items_order_idx" ON "_courses_v_blocks_audience_checklist_items" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_audience_checklist_items_parent_id_idx" ON "_courses_v_blocks_audience_checklist_items" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_audience_checklist_items_locale_idx" ON "_courses_v_blocks_audience_checklist_items" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_audience_checklist_items_text_idx" ON "_courses_v_blocks_audience_checklist_items" USING btree ("text");
  CREATE INDEX "_courses_v_blocks_audience_checklist_order_idx" ON "_courses_v_blocks_audience_checklist" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_audience_checklist_parent_id_idx" ON "_courses_v_blocks_audience_checklist" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_audience_checklist_path_idx" ON "_courses_v_blocks_audience_checklist" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_audience_checklist_locale_idx" ON "_courses_v_blocks_audience_checklist" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_audience_checklist_title_idx" ON "_courses_v_blocks_audience_checklist" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_stats_row_items_order_idx" ON "_courses_v_blocks_stats_row_items" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_stats_row_items_parent_id_idx" ON "_courses_v_blocks_stats_row_items" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_stats_row_items_locale_idx" ON "_courses_v_blocks_stats_row_items" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_stats_row_items_value_idx" ON "_courses_v_blocks_stats_row_items" USING btree ("value");
  CREATE INDEX "_courses_v_blocks_stats_row_items_label_idx" ON "_courses_v_blocks_stats_row_items" USING btree ("label");
  CREATE INDEX "_courses_v_blocks_stats_row_order_idx" ON "_courses_v_blocks_stats_row" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_stats_row_parent_id_idx" ON "_courses_v_blocks_stats_row" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_stats_row_path_idx" ON "_courses_v_blocks_stats_row" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_stats_row_locale_idx" ON "_courses_v_blocks_stats_row" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_film_strip_order_idx" ON "_courses_v_blocks_film_strip" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_film_strip_parent_id_idx" ON "_courses_v_blocks_film_strip" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_film_strip_path_idx" ON "_courses_v_blocks_film_strip" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_film_strip_locale_idx" ON "_courses_v_blocks_film_strip" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_film_strip_caption_idx" ON "_courses_v_blocks_film_strip" USING btree ("caption");
  CREATE INDEX "_courses_v_blocks_episode_carousel_order_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_episode_carousel_parent_id_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_episode_carousel_path_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_episode_carousel_locale_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_episode_carousel_course_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("course_id");
  CREATE INDEX "_courses_v_blocks_episode_carousel_title_idx" ON "_courses_v_blocks_episode_carousel" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_column_list_items_order_idx" ON "_courses_v_blocks_column_list_items" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_column_list_items_parent_id_idx" ON "_courses_v_blocks_column_list_items" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_column_list_items_locale_idx" ON "_courses_v_blocks_column_list_items" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_column_list_items_text_idx" ON "_courses_v_blocks_column_list_items" USING btree ("text");
  CREATE INDEX "_courses_v_blocks_column_list_order_idx" ON "_courses_v_blocks_column_list" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_column_list_parent_id_idx" ON "_courses_v_blocks_column_list" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_column_list_path_idx" ON "_courses_v_blocks_column_list" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_column_list_locale_idx" ON "_courses_v_blocks_column_list" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_column_list_title_idx" ON "_courses_v_blocks_column_list" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_plans_order_idx" ON "_courses_v_blocks_plans" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_plans_parent_id_idx" ON "_courses_v_blocks_plans" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_plans_path_idx" ON "_courses_v_blocks_plans" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_plans_locale_idx" ON "_courses_v_blocks_plans" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_plans_course_idx" ON "_courses_v_blocks_plans" USING btree ("course_id");
  CREATE INDEX "_courses_v_blocks_chat_f_a_q_order_idx" ON "_courses_v_blocks_chat_f_a_q" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_chat_f_a_q_parent_id_idx" ON "_courses_v_blocks_chat_f_a_q" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_chat_f_a_q_path_idx" ON "_courses_v_blocks_chat_f_a_q" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_chat_f_a_q_locale_idx" ON "_courses_v_blocks_chat_f_a_q" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_chat_f_a_q_title_idx" ON "_courses_v_blocks_chat_f_a_q" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_order_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_parent_id_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_path_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_locale_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_title_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("title");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_button_label_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("button_label");
  CREATE INDEX "_courses_v_blocks_viewfinder_c_t_a_button_path_idx" ON "_courses_v_blocks_viewfinder_c_t_a" USING btree ("button_path");
  CREATE INDEX "_courses_v_blocks_rich_text_order_idx" ON "_courses_v_blocks_rich_text" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_rich_text_parent_id_idx" ON "_courses_v_blocks_rich_text" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_rich_text_path_idx" ON "_courses_v_blocks_rich_text" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_rich_text_locale_idx" ON "_courses_v_blocks_rich_text" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_video_embed_order_idx" ON "_courses_v_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_video_embed_parent_id_idx" ON "_courses_v_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_video_embed_path_idx" ON "_courses_v_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_video_embed_locale_idx" ON "_courses_v_blocks_video_embed" USING btree ("_locale");
  CREATE INDEX "_courses_v_blocks_video_embed_video_idx" ON "_courses_v_blocks_video_embed" USING btree ("video_id");
  CREATE INDEX "_courses_v_blocks_video_embed_caption_idx" ON "_courses_v_blocks_video_embed" USING btree ("caption");
  CREATE INDEX "_courses_v_blocks_divider_order_idx" ON "_courses_v_blocks_divider" USING btree ("_order");
  CREATE INDEX "_courses_v_blocks_divider_parent_id_idx" ON "_courses_v_blocks_divider" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_blocks_divider_path_idx" ON "_courses_v_blocks_divider" USING btree ("_path");
  CREATE INDEX "_courses_v_blocks_divider_locale_idx" ON "_courses_v_blocks_divider" USING btree ("_locale");
  CREATE INDEX "_courses_v_parent_idx" ON "_courses_v" USING btree ("parent_id");
  CREATE INDEX "_courses_v_version_version_cover_idx" ON "_courses_v" USING btree ("version_cover_id");
  CREATE INDEX "_courses_v_version_version_level_idx" ON "_courses_v" USING btree ("version_level");
  CREATE INDEX "_courses_v_version_version_status_idx" ON "_courses_v" USING btree ("version_status");
  CREATE INDEX "_courses_v_version_instructor_version_instructor_user_idx" ON "_courses_v" USING btree ("version_instructor_user_id");
  CREATE INDEX "_courses_v_version_schedule_version_schedule_start_date_idx" ON "_courses_v" USING btree ("version_schedule_start_date");
  CREATE INDEX "_courses_v_version_schedule_version_schedule_end_date_idx" ON "_courses_v" USING btree ("version_schedule_end_date");
  CREATE INDEX "_courses_v_version_version_external_checkout_url_idx" ON "_courses_v" USING btree ("version_external_checkout_url");
  CREATE INDEX "_courses_v_version_version_native_checkout_enabled_idx" ON "_courses_v" USING btree ("version_native_checkout_enabled");
  CREATE INDEX "_courses_v_version_version_min_level_discount_idx" ON "_courses_v" USING btree ("version_min_level_discount");
  CREATE INDEX "_courses_v_version_version_order_idx" ON "_courses_v" USING btree ("version_order");
  CREATE INDEX "_courses_v_version_version_published_at_idx" ON "_courses_v" USING btree ("version_published_at");
  CREATE INDEX "_courses_v_version_version_min_level_idx" ON "_courses_v" USING btree ("version_min_level");
  CREATE INDEX "_courses_v_version_version_updated_at_idx" ON "_courses_v" USING btree ("version_updated_at");
  CREATE INDEX "_courses_v_version_version_created_at_idx" ON "_courses_v" USING btree ("version_created_at");
  CREATE INDEX "_courses_v_version_version__status_idx" ON "_courses_v" USING btree ("version__status");
  CREATE INDEX "_courses_v_created_at_idx" ON "_courses_v" USING btree ("created_at");
  CREATE INDEX "_courses_v_updated_at_idx" ON "_courses_v" USING btree ("updated_at");
  CREATE INDEX "_courses_v_snapshot_idx" ON "_courses_v" USING btree ("snapshot");
  CREATE INDEX "_courses_v_published_locale_idx" ON "_courses_v" USING btree ("published_locale");
  CREATE INDEX "_courses_v_latest_idx" ON "_courses_v" USING btree ("latest");
  CREATE INDEX "_courses_v_version_version_title_idx" ON "_courses_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_courses_v_version_version_slug_idx" ON "_courses_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_courses_v_version_version_promise_idx" ON "_courses_v_locales" USING btree ("version_promise","_locale");
  CREATE INDEX "_courses_v_version_version_duration_label_idx" ON "_courses_v_locales" USING btree ("version_duration_label","_locale");
  CREATE INDEX "_courses_v_version_instructor_version_instructor_name_idx" ON "_courses_v_locales" USING btree ("version_instructor_name","_locale");
  CREATE INDEX "_courses_v_version_schedule_version_schedule_label_idx" ON "_courses_v_locales" USING btree ("version_schedule_label","_locale");
  CREATE UNIQUE INDEX "_courses_v_locales_locale_parent_id_unique" ON "_courses_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_courses_v_locales_parent_id_idx" ON "_courses_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_courses_v_rels_order_idx" ON "_courses_v_rels" USING btree ("order");
  CREATE INDEX "_courses_v_rels_parent_idx" ON "_courses_v_rels" USING btree ("parent_id");
  CREATE INDEX "_courses_v_rels_path_idx" ON "_courses_v_rels" USING btree ("path");
  CREATE INDEX "_courses_v_rels_locale_idx" ON "_courses_v_rels" USING btree ("locale");
  CREATE INDEX "_courses_v_rels_faqs_id_idx" ON "_courses_v_rels" USING btree ("faqs_id","locale");
  CREATE INDEX "_courses_v_rels_reels_id_idx" ON "_courses_v_rels" USING btree ("reels_id","locale");
  CREATE INDEX "_courses_v_rels_media_id_idx" ON "_courses_v_rels" USING btree ("media_id","locale");
  CREATE INDEX "_courses_v_rels_plans_id_idx" ON "_courses_v_rels" USING btree ("plans_id","locale");
  CREATE INDEX "course_waitlist_course_idx" ON "course_waitlist" USING btree ("course_id");
  CREATE INDEX "course_waitlist_email_idx" ON "course_waitlist" USING btree ("email");
  CREATE INDEX "course_waitlist_user_id_idx" ON "course_waitlist" USING btree ("user_id_id");
  CREATE INDEX "course_waitlist_locale_idx" ON "course_waitlist" USING btree ("locale");
  CREATE INDEX "course_waitlist_updated_at_idx" ON "course_waitlist" USING btree ("updated_at");
  CREATE INDEX "course_waitlist_created_at_idx" ON "course_waitlist" USING btree ("created_at");
  CREATE UNIQUE INDEX "course_email_idx" ON "course_waitlist" USING btree ("course_id","email");
  CREATE INDEX "course_enrollments_user_idx" ON "course_enrollments" USING btree ("user_id");
  CREATE INDEX "course_enrollments_course_idx" ON "course_enrollments" USING btree ("course_id");
  CREATE INDEX "course_enrollments_source_idx" ON "course_enrollments" USING btree ("source");
  CREATE INDEX "course_enrollments_granted_at_idx" ON "course_enrollments" USING btree ("granted_at");
  CREATE INDEX "course_enrollments_expires_at_idx" ON "course_enrollments" USING btree ("expires_at");
  CREATE INDEX "course_enrollments_updated_at_idx" ON "course_enrollments" USING btree ("updated_at");
  CREATE INDEX "course_enrollments_created_at_idx" ON "course_enrollments" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_course_idx" ON "course_enrollments" USING btree ("user_id","course_id");
  CREATE INDEX "plans_perks_order_idx" ON "plans_perks" USING btree ("_order");
  CREATE INDEX "plans_perks_parent_id_idx" ON "plans_perks" USING btree ("_parent_id");
  CREATE INDEX "plans_perks_text_idx" ON "plans_perks_locales" USING btree ("text","_locale");
  CREATE UNIQUE INDEX "plans_perks_locales_locale_parent_id_unique" ON "plans_perks_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "plans_perks_locales_parent_id_idx" ON "plans_perks_locales" USING btree ("_parent_id");
  CREATE INDEX "plans_prices_order_idx" ON "plans_prices" USING btree ("_order");
  CREATE INDEX "plans_prices_parent_id_idx" ON "plans_prices" USING btree ("_parent_id");
  CREATE INDEX "plans_prices_currency_idx" ON "plans_prices" USING btree ("currency");
  CREATE INDEX "plans_prices_interval_idx" ON "plans_prices" USING btree ("interval");
  CREATE INDEX "plans_prices_amount_idx" ON "plans_prices" USING btree ("amount");
  CREATE UNIQUE INDEX "plans_code_idx" ON "plans" USING btree ("code");
  CREATE INDEX "plans_level_idx" ON "plans" USING btree ("level");
  CREATE INDEX "plans_sort_idx" ON "plans" USING btree ("sort");
  CREATE INDEX "plans_is_active_idx" ON "plans" USING btree ("is_active");
  CREATE INDEX "plans_updated_at_idx" ON "plans" USING btree ("updated_at");
  CREATE INDEX "plans_created_at_idx" ON "plans" USING btree ("created_at");
  CREATE INDEX "plans_name_idx" ON "plans_locales" USING btree ("name","_locale");
  CREATE INDEX "plans_tagline_idx" ON "plans_locales" USING btree ("tagline","_locale");
  CREATE UNIQUE INDEX "plans_locales_locale_parent_id_unique" ON "plans_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "plans_locales_parent_id_idx" ON "plans_locales" USING btree ("_parent_id");
  CREATE INDEX "subscriptions_user_idx" ON "subscriptions" USING btree ("user_id");
  CREATE INDEX "subscriptions_plan_idx" ON "subscriptions" USING btree ("plan_id");
  CREATE INDEX "subscriptions_status_idx" ON "subscriptions" USING btree ("status");
  CREATE INDEX "subscriptions_provider_idx" ON "subscriptions" USING btree ("provider");
  CREATE INDEX "subscriptions_provider_subscription_id_idx" ON "subscriptions" USING btree ("provider_subscription_id");
  CREATE INDEX "subscriptions_current_period_start_idx" ON "subscriptions" USING btree ("current_period_start");
  CREATE INDEX "subscriptions_current_period_end_idx" ON "subscriptions" USING btree ("current_period_end");
  CREATE INDEX "subscriptions_cancel_at_period_end_idx" ON "subscriptions" USING btree ("cancel_at_period_end");
  CREATE INDEX "subscriptions_canceled_at_idx" ON "subscriptions" USING btree ("canceled_at");
  CREATE INDEX "subscriptions_grace_ends_at_idx" ON "subscriptions" USING btree ("grace_ends_at");
  CREATE INDEX "subscriptions_currency_idx" ON "subscriptions" USING btree ("currency");
  CREATE INDEX "subscriptions_amount_idx" ON "subscriptions" USING btree ("amount");
  CREATE INDEX "subscriptions_updated_at_idx" ON "subscriptions" USING btree ("updated_at");
  CREATE INDEX "subscriptions_created_at_idx" ON "subscriptions" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_providerSubscriptionId_idx" ON "subscriptions" USING btree ("provider","provider_subscription_id");
  CREATE INDEX "payments_user_idx" ON "payments" USING btree ("user_id");
  CREATE INDEX "payments_subscription_idx" ON "payments" USING btree ("subscription_id");
  CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");
  CREATE INDEX "payments_course_idx" ON "payments" USING btree ("course_id");
  CREATE INDEX "payments_provider_idx" ON "payments" USING btree ("provider");
  CREATE INDEX "payments_provider_payment_id_idx" ON "payments" USING btree ("provider_payment_id");
  CREATE UNIQUE INDEX "payments_idempotency_key_idx" ON "payments" USING btree ("idempotency_key");
  CREATE INDEX "payments_status_idx" ON "payments" USING btree ("status");
  CREATE INDEX "payments_amount_idx" ON "payments" USING btree ("amount");
  CREATE INDEX "payments_currency_idx" ON "payments" USING btree ("currency");
  CREATE INDEX "payments_paid_at_idx" ON "payments" USING btree ("paid_at");
  CREATE INDEX "payments_updated_at_idx" ON "payments" USING btree ("updated_at");
  CREATE INDEX "payments_created_at_idx" ON "payments" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_providerPaymentId_idx" ON "payments" USING btree ("provider","provider_payment_id");
  CREATE UNIQUE INDEX "promo_codes_code_idx" ON "promo_codes" USING btree ("code");
  CREATE INDEX "promo_codes_type_idx" ON "promo_codes" USING btree ("type");
  CREATE INDEX "promo_codes_value_idx" ON "promo_codes" USING btree ("value");
  CREATE INDEX "promo_codes_currency_idx" ON "promo_codes" USING btree ("currency");
  CREATE INDEX "promo_codes_max_uses_idx" ON "promo_codes" USING btree ("max_uses");
  CREATE INDEX "promo_codes_used_count_idx" ON "promo_codes" USING btree ("used_count");
  CREATE INDEX "promo_codes_starts_at_idx" ON "promo_codes" USING btree ("starts_at");
  CREATE INDEX "promo_codes_ends_at_idx" ON "promo_codes" USING btree ("ends_at");
  CREATE INDEX "promo_codes_plan_idx" ON "promo_codes" USING btree ("plan_id");
  CREATE INDEX "promo_codes_updated_at_idx" ON "promo_codes" USING btree ("updated_at");
  CREATE INDEX "promo_codes_created_at_idx" ON "promo_codes" USING btree ("created_at");
  CREATE UNIQUE INDEX "gift_subscriptions_code_idx" ON "gift_subscriptions" USING btree ("code");
  CREATE INDEX "gift_subscriptions_plan_idx" ON "gift_subscriptions" USING btree ("plan_id");
  CREATE INDEX "gift_subscriptions_months_idx" ON "gift_subscriptions" USING btree ("months");
  CREATE INDEX "gift_subscriptions_buyer_idx" ON "gift_subscriptions" USING btree ("buyer_id");
  CREATE INDEX "gift_subscriptions_redeemed_by_idx" ON "gift_subscriptions" USING btree ("redeemed_by_id");
  CREATE INDEX "gift_subscriptions_redeemed_at_idx" ON "gift_subscriptions" USING btree ("redeemed_at");
  CREATE INDEX "gift_subscriptions_updated_at_idx" ON "gift_subscriptions" USING btree ("updated_at");
  CREATE INDEX "gift_subscriptions_created_at_idx" ON "gift_subscriptions" USING btree ("created_at");
  CREATE INDEX "webhook_events_provider_idx" ON "webhook_events" USING btree ("provider");
  CREATE INDEX "webhook_events_event_id_idx" ON "webhook_events" USING btree ("event_id");
  CREATE INDEX "webhook_events_status_idx" ON "webhook_events" USING btree ("status");
  CREATE INDEX "webhook_events_attempts_idx" ON "webhook_events" USING btree ("attempts");
  CREATE INDEX "webhook_events_updated_at_idx" ON "webhook_events" USING btree ("updated_at");
  CREATE INDEX "webhook_events_created_at_idx" ON "webhook_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "provider_eventId_idx" ON "webhook_events" USING btree ("provider","event_id");
  CREATE INDEX "product_categories_published_at_idx" ON "product_categories" USING btree ("published_at");
  CREATE INDEX "product_categories_min_level_idx" ON "product_categories" USING btree ("min_level");
  CREATE INDEX "product_categories_updated_at_idx" ON "product_categories" USING btree ("updated_at");
  CREATE INDEX "product_categories_created_at_idx" ON "product_categories" USING btree ("created_at");
  CREATE INDEX "product_categories__status_idx" ON "product_categories" USING btree ("_status");
  CREATE INDEX "product_categories_title_idx" ON "product_categories_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "product_categories_slug_idx" ON "product_categories_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "product_categories_locales_locale_parent_id_unique" ON "product_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "product_categories_locales_parent_id_idx" ON "product_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "_product_categories_v_parent_idx" ON "_product_categories_v" USING btree ("parent_id");
  CREATE INDEX "_product_categories_v_version_version_published_at_idx" ON "_product_categories_v" USING btree ("version_published_at");
  CREATE INDEX "_product_categories_v_version_version_min_level_idx" ON "_product_categories_v" USING btree ("version_min_level");
  CREATE INDEX "_product_categories_v_version_version_updated_at_idx" ON "_product_categories_v" USING btree ("version_updated_at");
  CREATE INDEX "_product_categories_v_version_version_created_at_idx" ON "_product_categories_v" USING btree ("version_created_at");
  CREATE INDEX "_product_categories_v_version_version__status_idx" ON "_product_categories_v" USING btree ("version__status");
  CREATE INDEX "_product_categories_v_created_at_idx" ON "_product_categories_v" USING btree ("created_at");
  CREATE INDEX "_product_categories_v_updated_at_idx" ON "_product_categories_v" USING btree ("updated_at");
  CREATE INDEX "_product_categories_v_snapshot_idx" ON "_product_categories_v" USING btree ("snapshot");
  CREATE INDEX "_product_categories_v_published_locale_idx" ON "_product_categories_v" USING btree ("published_locale");
  CREATE INDEX "_product_categories_v_latest_idx" ON "_product_categories_v" USING btree ("latest");
  CREATE INDEX "_product_categories_v_version_version_title_idx" ON "_product_categories_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_product_categories_v_version_version_slug_idx" ON "_product_categories_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_product_categories_v_locales_locale_parent_id_unique" ON "_product_categories_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_product_categories_v_locales_parent_id_idx" ON "_product_categories_v_locales" USING btree ("_parent_id");
  CREATE INDEX "products_prices_order_idx" ON "products_prices" USING btree ("_order");
  CREATE INDEX "products_prices_parent_id_idx" ON "products_prices" USING btree ("_parent_id");
  CREATE INDEX "products_prices_currency_idx" ON "products_prices" USING btree ("currency");
  CREATE INDEX "products_prices_amount_idx" ON "products_prices" USING btree ("amount");
  CREATE INDEX "products_prices_vip_amount_idx" ON "products_prices" USING btree ("vip_amount");
  CREATE INDEX "products_variants_options_order_idx" ON "products_variants_options" USING btree ("_order");
  CREATE INDEX "products_variants_options_parent_id_idx" ON "products_variants_options" USING btree ("_parent_id");
  CREATE INDEX "products_variants_options_name_idx" ON "products_variants_options_locales" USING btree ("name","_locale");
  CREATE INDEX "products_variants_options_value_idx" ON "products_variants_options_locales" USING btree ("value","_locale");
  CREATE UNIQUE INDEX "products_variants_options_locales_locale_parent_id_unique" ON "products_variants_options_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "products_variants_options_locales_parent_id_idx" ON "products_variants_options_locales" USING btree ("_parent_id");
  CREATE INDEX "products_variants_order_idx" ON "products_variants" USING btree ("_order");
  CREATE INDEX "products_variants_parent_id_idx" ON "products_variants" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_variants_sku_idx" ON "products_variants" USING btree ("sku");
  CREATE INDEX "products_variants_stock_idx" ON "products_variants" USING btree ("stock");
  CREATE INDEX "products_variants_reserved_idx" ON "products_variants" USING btree ("reserved");
  CREATE INDEX "products_category_idx" ON "products" USING btree ("category_id");
  CREATE INDEX "products_is_active_idx" ON "products" USING btree ("is_active");
  CREATE INDEX "products_is_drop_idx" ON "products" USING btree ("is_drop");
  CREATE INDEX "products_drop_at_idx" ON "products" USING btree ("drop_at");
  CREATE INDEX "products_is_preorder_idx" ON "products" USING btree ("is_preorder");
  CREATE INDEX "products_vip_early_access_minutes_idx" ON "products" USING btree ("vip_early_access_minutes");
  CREATE INDEX "products_published_at_idx" ON "products" USING btree ("published_at");
  CREATE INDEX "products_min_level_idx" ON "products" USING btree ("min_level");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE INDEX "products__status_idx" ON "products" USING btree ("_status");
  CREATE INDEX "products_title_idx" ON "products_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "products_slug_idx" ON "products_locales" USING btree ("slug","_locale");
  CREATE UNIQUE INDEX "products_locales_locale_parent_id_unique" ON "products_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "products_locales_parent_id_idx" ON "products_locales" USING btree ("_parent_id");
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_media_id_idx" ON "products_rels" USING btree ("media_id");
  CREATE INDEX "_products_v_version_prices_order_idx" ON "_products_v_version_prices" USING btree ("_order");
  CREATE INDEX "_products_v_version_prices_parent_id_idx" ON "_products_v_version_prices" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_prices_currency_idx" ON "_products_v_version_prices" USING btree ("currency");
  CREATE INDEX "_products_v_version_prices_amount_idx" ON "_products_v_version_prices" USING btree ("amount");
  CREATE INDEX "_products_v_version_prices_vip_amount_idx" ON "_products_v_version_prices" USING btree ("vip_amount");
  CREATE INDEX "_products_v_version_variants_options_order_idx" ON "_products_v_version_variants_options" USING btree ("_order");
  CREATE INDEX "_products_v_version_variants_options_parent_id_idx" ON "_products_v_version_variants_options" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_variants_options_name_idx" ON "_products_v_version_variants_options_locales" USING btree ("name","_locale");
  CREATE INDEX "_products_v_version_variants_options_value_idx" ON "_products_v_version_variants_options_locales" USING btree ("value","_locale");
  CREATE UNIQUE INDEX "_products_v_version_variants_options_locales_locale_parent_i" ON "_products_v_version_variants_options_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_products_v_version_variants_options_locales_parent_id_idx" ON "_products_v_version_variants_options_locales" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_variants_order_idx" ON "_products_v_version_variants" USING btree ("_order");
  CREATE INDEX "_products_v_version_variants_parent_id_idx" ON "_products_v_version_variants" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_variants_sku_idx" ON "_products_v_version_variants" USING btree ("sku");
  CREATE INDEX "_products_v_version_variants_stock_idx" ON "_products_v_version_variants" USING btree ("stock");
  CREATE INDEX "_products_v_version_variants_reserved_idx" ON "_products_v_version_variants" USING btree ("reserved");
  CREATE INDEX "_products_v_parent_idx" ON "_products_v" USING btree ("parent_id");
  CREATE INDEX "_products_v_version_version_category_idx" ON "_products_v" USING btree ("version_category_id");
  CREATE INDEX "_products_v_version_version_is_active_idx" ON "_products_v" USING btree ("version_is_active");
  CREATE INDEX "_products_v_version_version_is_drop_idx" ON "_products_v" USING btree ("version_is_drop");
  CREATE INDEX "_products_v_version_version_drop_at_idx" ON "_products_v" USING btree ("version_drop_at");
  CREATE INDEX "_products_v_version_version_is_preorder_idx" ON "_products_v" USING btree ("version_is_preorder");
  CREATE INDEX "_products_v_version_version_vip_early_access_minutes_idx" ON "_products_v" USING btree ("version_vip_early_access_minutes");
  CREATE INDEX "_products_v_version_version_published_at_idx" ON "_products_v" USING btree ("version_published_at");
  CREATE INDEX "_products_v_version_version_min_level_idx" ON "_products_v" USING btree ("version_min_level");
  CREATE INDEX "_products_v_version_version_updated_at_idx" ON "_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_products_v_version_version_created_at_idx" ON "_products_v" USING btree ("version_created_at");
  CREATE INDEX "_products_v_version_version__status_idx" ON "_products_v" USING btree ("version__status");
  CREATE INDEX "_products_v_created_at_idx" ON "_products_v" USING btree ("created_at");
  CREATE INDEX "_products_v_updated_at_idx" ON "_products_v" USING btree ("updated_at");
  CREATE INDEX "_products_v_snapshot_idx" ON "_products_v" USING btree ("snapshot");
  CREATE INDEX "_products_v_published_locale_idx" ON "_products_v" USING btree ("published_locale");
  CREATE INDEX "_products_v_latest_idx" ON "_products_v" USING btree ("latest");
  CREATE INDEX "_products_v_version_version_title_idx" ON "_products_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_products_v_version_version_slug_idx" ON "_products_v_locales" USING btree ("version_slug","_locale");
  CREATE UNIQUE INDEX "_products_v_locales_locale_parent_id_unique" ON "_products_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_products_v_locales_parent_id_idx" ON "_products_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_products_v_rels_order_idx" ON "_products_v_rels" USING btree ("order");
  CREATE INDEX "_products_v_rels_parent_idx" ON "_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_products_v_rels_path_idx" ON "_products_v_rels" USING btree ("path");
  CREATE INDEX "_products_v_rels_media_id_idx" ON "_products_v_rels" USING btree ("media_id");
  CREATE INDEX "carts_items_order_idx" ON "carts_items" USING btree ("_order");
  CREATE INDEX "carts_items_parent_id_idx" ON "carts_items" USING btree ("_parent_id");
  CREATE INDEX "carts_items_product_idx" ON "carts_items" USING btree ("product_id");
  CREATE INDEX "carts_items_sku_idx" ON "carts_items" USING btree ("sku");
  CREATE INDEX "carts_items_qty_idx" ON "carts_items" USING btree ("qty");
  CREATE INDEX "carts_user_idx" ON "carts" USING btree ("user_id");
  CREATE UNIQUE INDEX "carts_token_idx" ON "carts" USING btree ("token");
  CREATE INDEX "carts_currency_idx" ON "carts" USING btree ("currency");
  CREATE INDEX "carts_updated_at_idx" ON "carts" USING btree ("updated_at");
  CREATE INDEX "carts_created_at_idx" ON "carts" USING btree ("created_at");
  CREATE INDEX "orders_items_order_idx" ON "orders_items" USING btree ("_order");
  CREATE INDEX "orders_items_parent_id_idx" ON "orders_items" USING btree ("_parent_id");
  CREATE INDEX "orders_items_sku_idx" ON "orders_items" USING btree ("sku");
  CREATE INDEX "orders_items_title_snapshot_idx" ON "orders_items" USING btree ("title_snapshot");
  CREATE INDEX "orders_items_price_idx" ON "orders_items" USING btree ("price");
  CREATE INDEX "orders_items_qty_idx" ON "orders_items" USING btree ("qty");
  CREATE INDEX "orders_user_idx" ON "orders" USING btree ("user_id");
  CREATE UNIQUE INDEX "orders_number_idx" ON "orders" USING btree ("number");
  CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");
  CREATE INDEX "orders_currency_idx" ON "orders" USING btree ("currency");
  CREATE INDEX "orders_subtotal_idx" ON "orders" USING btree ("subtotal");
  CREATE INDEX "orders_discount_idx" ON "orders" USING btree ("discount");
  CREATE INDEX "orders_shipping_cost_idx" ON "orders" USING btree ("shipping_cost");
  CREATE INDEX "orders_total_idx" ON "orders" USING btree ("total");
  CREATE INDEX "orders_shipping_method_idx" ON "orders" USING btree ("shipping_method");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  CREATE INDEX "stock_reservations_sku_idx" ON "stock_reservations" USING btree ("sku");
  CREATE INDEX "stock_reservations_cart_idx" ON "stock_reservations" USING btree ("cart_id");
  CREATE INDEX "stock_reservations_qty_idx" ON "stock_reservations" USING btree ("qty");
  CREATE INDEX "stock_reservations_expires_at_idx" ON "stock_reservations" USING btree ("expires_at");
  CREATE INDEX "stock_reservations_updated_at_idx" ON "stock_reservations" USING btree ("updated_at");
  CREATE INDEX "stock_reservations_created_at_idx" ON "stock_reservations" USING btree ("created_at");
  CREATE INDEX "sku_expiresAt_idx" ON "stock_reservations" USING btree ("sku","expires_at");
  CREATE INDEX "ad_requests_company_idx" ON "ad_requests" USING btree ("company");
  CREATE INDEX "ad_requests_contact_name_idx" ON "ad_requests" USING btree ("contact_name");
  CREATE INDEX "ad_requests_email_idx" ON "ad_requests" USING btree ("email");
  CREATE INDEX "ad_requests_status_idx" ON "ad_requests" USING btree ("status");
  CREATE INDEX "ad_requests_updated_at_idx" ON "ad_requests" USING btree ("updated_at");
  CREATE INDEX "ad_requests_created_at_idx" ON "ad_requests" USING btree ("created_at");
  CREATE INDEX "page_views_date_idx" ON "page_views" USING btree ("date");
  CREATE INDEX "page_views_path_idx" ON "page_views" USING btree ("path");
  CREATE INDEX "page_views_locale_idx" ON "page_views" USING btree ("locale");
  CREATE INDEX "page_views_referrer_host_idx" ON "page_views" USING btree ("referrer_host");
  CREATE INDEX "page_views_utm_source_idx" ON "page_views" USING btree ("utm_source");
  CREATE INDEX "page_views_utm_medium_idx" ON "page_views" USING btree ("utm_medium");
  CREATE INDEX "page_views_utm_campaign_idx" ON "page_views" USING btree ("utm_campaign");
  CREATE INDEX "page_views_count_idx" ON "page_views" USING btree ("count");
  CREATE INDEX "page_views_updated_at_idx" ON "page_views" USING btree ("updated_at");
  CREATE INDEX "page_views_created_at_idx" ON "page_views" USING btree ("created_at");
  CREATE UNIQUE INDEX "date_path_locale_referrerHost_utmSource_utmMedium_utmCam_idx" ON "page_views" USING btree ("date","path","locale","referrer_host","utm_source","utm_medium","utm_campaign");
  CREATE UNIQUE INDEX "short_links_slug_idx" ON "short_links" USING btree ("slug");
  CREATE INDEX "short_links_target_path_idx" ON "short_links" USING btree ("target_path");
  CREATE INDEX "short_links_clicks_idx" ON "short_links" USING btree ("clicks");
  CREATE INDEX "short_links_updated_at_idx" ON "short_links" USING btree ("updated_at");
  CREATE INDEX "short_links_created_at_idx" ON "short_links" USING btree ("created_at");
  CREATE INDEX "forum_categories_is_vip_only_idx" ON "forum_categories" USING btree ("is_vip_only");
  CREATE INDEX "forum_categories_is_adult_idx" ON "forum_categories" USING btree ("is_adult");
  CREATE INDEX "forum_categories_sort_idx" ON "forum_categories" USING btree ("sort");
  CREATE INDEX "forum_categories_threads_count_idx" ON "forum_categories" USING btree ("threads_count");
  CREATE INDEX "forum_categories_posts_count_idx" ON "forum_categories" USING btree ("posts_count");
  CREATE INDEX "forum_categories_published_at_idx" ON "forum_categories" USING btree ("published_at");
  CREATE INDEX "forum_categories_min_level_idx" ON "forum_categories" USING btree ("min_level");
  CREATE INDEX "forum_categories_updated_at_idx" ON "forum_categories" USING btree ("updated_at");
  CREATE INDEX "forum_categories_created_at_idx" ON "forum_categories" USING btree ("created_at");
  CREATE INDEX "forum_categories__status_idx" ON "forum_categories" USING btree ("_status");
  CREATE UNIQUE INDEX "forum_categories_slug_idx" ON "forum_categories_locales" USING btree ("slug","_locale");
  CREATE INDEX "forum_categories_title_idx" ON "forum_categories_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "forum_categories_locales_locale_parent_id_unique" ON "forum_categories_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "forum_categories_locales_parent_id_idx" ON "forum_categories_locales" USING btree ("_parent_id");
  CREATE INDEX "_forum_categories_v_parent_idx" ON "_forum_categories_v" USING btree ("parent_id");
  CREATE INDEX "_forum_categories_v_version_version_is_vip_only_idx" ON "_forum_categories_v" USING btree ("version_is_vip_only");
  CREATE INDEX "_forum_categories_v_version_version_is_adult_idx" ON "_forum_categories_v" USING btree ("version_is_adult");
  CREATE INDEX "_forum_categories_v_version_version_sort_idx" ON "_forum_categories_v" USING btree ("version_sort");
  CREATE INDEX "_forum_categories_v_version_version_threads_count_idx" ON "_forum_categories_v" USING btree ("version_threads_count");
  CREATE INDEX "_forum_categories_v_version_version_posts_count_idx" ON "_forum_categories_v" USING btree ("version_posts_count");
  CREATE INDEX "_forum_categories_v_version_version_published_at_idx" ON "_forum_categories_v" USING btree ("version_published_at");
  CREATE INDEX "_forum_categories_v_version_version_min_level_idx" ON "_forum_categories_v" USING btree ("version_min_level");
  CREATE INDEX "_forum_categories_v_version_version_updated_at_idx" ON "_forum_categories_v" USING btree ("version_updated_at");
  CREATE INDEX "_forum_categories_v_version_version_created_at_idx" ON "_forum_categories_v" USING btree ("version_created_at");
  CREATE INDEX "_forum_categories_v_version_version__status_idx" ON "_forum_categories_v" USING btree ("version__status");
  CREATE INDEX "_forum_categories_v_created_at_idx" ON "_forum_categories_v" USING btree ("created_at");
  CREATE INDEX "_forum_categories_v_updated_at_idx" ON "_forum_categories_v" USING btree ("updated_at");
  CREATE INDEX "_forum_categories_v_snapshot_idx" ON "_forum_categories_v" USING btree ("snapshot");
  CREATE INDEX "_forum_categories_v_published_locale_idx" ON "_forum_categories_v" USING btree ("published_locale");
  CREATE INDEX "_forum_categories_v_latest_idx" ON "_forum_categories_v" USING btree ("latest");
  CREATE INDEX "_forum_categories_v_version_version_slug_idx" ON "_forum_categories_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_forum_categories_v_version_version_title_idx" ON "_forum_categories_v_locales" USING btree ("version_title","_locale");
  CREATE UNIQUE INDEX "_forum_categories_v_locales_locale_parent_id_unique" ON "_forum_categories_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_forum_categories_v_locales_parent_id_idx" ON "_forum_categories_v_locales" USING btree ("_parent_id");
  CREATE INDEX "threads_category_idx" ON "threads" USING btree ("category_id");
  CREATE INDEX "threads_author_idx" ON "threads" USING btree ("author_id");
  CREATE INDEX "threads_title_idx" ON "threads" USING btree ("title");
  CREATE INDEX "threads_language_idx" ON "threads" USING btree ("language");
  CREATE INDEX "threads_is_pinned_idx" ON "threads" USING btree ("is_pinned");
  CREATE INDEX "threads_is_locked_idx" ON "threads" USING btree ("is_locked");
  CREATE INDEX "threads_is_official_idx" ON "threads" USING btree ("is_official");
  CREATE INDEX "threads_linked_collection_idx" ON "threads" USING btree ("linked_collection");
  CREATE INDEX "threads_linked_id_idx" ON "threads" USING btree ("linked_id");
  CREATE INDEX "threads_replies_count_idx" ON "threads" USING btree ("replies_count");
  CREATE INDEX "threads_reactions_count_idx" ON "threads" USING btree ("reactions_count");
  CREATE INDEX "threads_views_count_idx" ON "threads" USING btree ("views_count");
  CREATE INDEX "threads_hot_score_idx" ON "threads" USING btree ("hot_score");
  CREATE INDEX "threads_last_post_at_idx" ON "threads" USING btree ("last_post_at");
  CREATE INDEX "threads_deleted_at_idx" ON "threads" USING btree ("deleted_at");
  CREATE INDEX "threads_updated_at_idx" ON "threads" USING btree ("updated_at");
  CREATE INDEX "threads_created_at_idx" ON "threads" USING btree ("created_at");
  CREATE INDEX "category_isPinned_lastPostAt_idx" ON "threads" USING btree ("category_id","is_pinned","last_post_at");
  CREATE INDEX "posts_forum_thread_idx" ON "posts_forum" USING btree ("thread_id");
  CREATE INDEX "posts_forum_author_idx" ON "posts_forum" USING btree ("author_id");
  CREATE INDEX "posts_forum_parent_idx" ON "posts_forum" USING btree ("parent_id");
  CREATE INDEX "posts_forum_depth_idx" ON "posts_forum" USING btree ("depth");
  CREATE INDEX "posts_forum_status_idx" ON "posts_forum" USING btree ("status");
  CREATE INDEX "posts_forum_reactions_count_idx" ON "posts_forum" USING btree ("reactions_count");
  CREATE INDEX "posts_forum_edited_at_idx" ON "posts_forum" USING btree ("edited_at");
  CREATE INDEX "posts_forum_deleted_at_idx" ON "posts_forum" USING btree ("deleted_at");
  CREATE INDEX "posts_forum_updated_at_idx" ON "posts_forum" USING btree ("updated_at");
  CREATE INDEX "posts_forum_created_at_idx" ON "posts_forum" USING btree ("created_at");
  CREATE INDEX "post_revisions_post_idx" ON "post_revisions" USING btree ("post_id");
  CREATE INDEX "post_revisions_updated_at_idx" ON "post_revisions" USING btree ("updated_at");
  CREATE INDEX "post_revisions_created_at_idx" ON "post_revisions" USING btree ("created_at");
  CREATE INDEX "reactions_user_idx" ON "reactions" USING btree ("user_id");
  CREATE INDEX "reactions_target_collection_idx" ON "reactions" USING btree ("target_collection");
  CREATE INDEX "reactions_target_id_idx" ON "reactions" USING btree ("target_id");
  CREATE INDEX "reactions_type_idx" ON "reactions" USING btree ("type");
  CREATE INDEX "reactions_updated_at_idx" ON "reactions" USING btree ("updated_at");
  CREATE INDEX "reactions_created_at_idx" ON "reactions" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_targetCollection_targetId_type_idx" ON "reactions" USING btree ("user_id","target_collection","target_id","type");
  CREATE INDEX "thread_subscriptions_thread_idx" ON "thread_subscriptions" USING btree ("thread_id");
  CREATE INDEX "thread_subscriptions_user_idx" ON "thread_subscriptions" USING btree ("user_id");
  CREATE INDEX "thread_subscriptions_updated_at_idx" ON "thread_subscriptions" USING btree ("updated_at");
  CREATE INDEX "thread_subscriptions_created_at_idx" ON "thread_subscriptions" USING btree ("created_at");
  CREATE UNIQUE INDEX "thread_user_idx" ON "thread_subscriptions" USING btree ("thread_id","user_id");
  CREATE INDEX "mentions_post_idx" ON "mentions" USING btree ("post_id");
  CREATE INDEX "mentions_mentioned_user_idx" ON "mentions" USING btree ("mentioned_user_id");
  CREATE INDEX "mentions_updated_at_idx" ON "mentions" USING btree ("updated_at");
  CREATE INDEX "mentions_created_at_idx" ON "mentions" USING btree ("created_at");
  CREATE UNIQUE INDEX "post_mentionedUser_idx" ON "mentions" USING btree ("post_id","mentioned_user_id");
  CREATE INDEX "favorites_user_idx" ON "favorites" USING btree ("user_id");
  CREATE INDEX "favorites_target_collection_idx" ON "favorites" USING btree ("target_collection");
  CREATE INDEX "favorites_target_id_idx" ON "favorites" USING btree ("target_id");
  CREATE INDEX "favorites_updated_at_idx" ON "favorites" USING btree ("updated_at");
  CREATE INDEX "favorites_created_at_idx" ON "favorites" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_targetCollection_targetId_idx" ON "favorites" USING btree ("user_id","target_collection","target_id");
  CREATE INDEX "fan_uploads_author_idx" ON "fan_uploads" USING btree ("author_id");
  CREATE INDEX "fan_uploads_kind_idx" ON "fan_uploads" USING btree ("kind");
  CREATE INDEX "fan_uploads_source_idx" ON "fan_uploads" USING btree ("source");
  CREATE INDEX "fan_uploads_media_idx" ON "fan_uploads" USING btree ("media_id");
  CREATE INDEX "fan_uploads_poster_idx" ON "fan_uploads" USING btree ("poster_id");
  CREATE INDEX "fan_uploads_duration_sec_idx" ON "fan_uploads" USING btree ("duration_sec");
  CREATE INDEX "fan_uploads_language_idx" ON "fan_uploads" USING btree ("language");
  CREATE INDEX "fan_uploads_city_idx" ON "fan_uploads" USING btree ("city");
  CREATE INDEX "fan_uploads_country_code_idx" ON "fan_uploads" USING btree ("country_code");
  CREATE INDEX "fan_uploads_status_idx" ON "fan_uploads" USING btree ("status");
  CREATE INDEX "fan_uploads_likes_count_idx" ON "fan_uploads" USING btree ("likes_count");
  CREATE INDEX "fan_uploads_views_count_idx" ON "fan_uploads" USING btree ("views_count");
  CREATE INDEX "fan_uploads_contest_idx" ON "fan_uploads" USING btree ("contest_id");
  CREATE INDEX "fan_uploads_linked_event_idx" ON "fan_uploads" USING btree ("linked_event_id");
  CREATE INDEX "fan_uploads_linked_track_idx" ON "fan_uploads" USING btree ("linked_track_id");
  CREATE INDEX "fan_uploads_perceptual_hash_idx" ON "fan_uploads" USING btree ("perceptual_hash");
  CREATE INDEX "fan_uploads_approved_at_idx" ON "fan_uploads" USING btree ("approved_at");
  CREATE INDEX "fan_uploads_is_fan_video_of_the_week_idx" ON "fan_uploads" USING btree ("is_fan_video_of_the_week");
  CREATE INDEX "fan_uploads_artist_reply_idx" ON "fan_uploads" USING btree ("artist_reply_id");
  CREATE INDEX "fan_uploads_updated_at_idx" ON "fan_uploads" USING btree ("updated_at");
  CREATE INDEX "fan_uploads_created_at_idx" ON "fan_uploads" USING btree ("created_at");
  CREATE INDEX "fan_uploads_texts_order_parent" ON "fan_uploads_texts" USING btree ("order","parent_id");
  CREATE INDEX "fan_uploads_texts_text_idx" ON "fan_uploads_texts" USING btree ("text");
  CREATE INDEX "contests_starts_at_idx" ON "contests" USING btree ("starts_at");
  CREATE INDEX "contests_ends_at_idx" ON "contests" USING btree ("ends_at");
  CREATE INDEX "contests_voting_ends_at_idx" ON "contests" USING btree ("voting_ends_at");
  CREATE INDEX "contests_status_idx" ON "contests" USING btree ("status");
  CREATE INDEX "contests_winner_upload_idx" ON "contests" USING btree ("winner_upload_id");
  CREATE INDEX "contests_published_at_idx" ON "contests" USING btree ("published_at");
  CREATE INDEX "contests_min_level_idx" ON "contests" USING btree ("min_level");
  CREATE INDEX "contests_updated_at_idx" ON "contests" USING btree ("updated_at");
  CREATE INDEX "contests_created_at_idx" ON "contests" USING btree ("created_at");
  CREATE INDEX "contests__status_idx" ON "contests" USING btree ("_status");
  CREATE UNIQUE INDEX "contests_slug_idx" ON "contests_locales" USING btree ("slug","_locale");
  CREATE INDEX "contests_title_idx" ON "contests_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "contests_locales_locale_parent_id_unique" ON "contests_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "contests_locales_parent_id_idx" ON "contests_locales" USING btree ("_parent_id");
  CREATE INDEX "_contests_v_parent_idx" ON "_contests_v" USING btree ("parent_id");
  CREATE INDEX "_contests_v_version_version_starts_at_idx" ON "_contests_v" USING btree ("version_starts_at");
  CREATE INDEX "_contests_v_version_version_ends_at_idx" ON "_contests_v" USING btree ("version_ends_at");
  CREATE INDEX "_contests_v_version_version_voting_ends_at_idx" ON "_contests_v" USING btree ("version_voting_ends_at");
  CREATE INDEX "_contests_v_version_version_status_idx" ON "_contests_v" USING btree ("version_status");
  CREATE INDEX "_contests_v_version_version_winner_upload_idx" ON "_contests_v" USING btree ("version_winner_upload_id");
  CREATE INDEX "_contests_v_version_version_published_at_idx" ON "_contests_v" USING btree ("version_published_at");
  CREATE INDEX "_contests_v_version_version_min_level_idx" ON "_contests_v" USING btree ("version_min_level");
  CREATE INDEX "_contests_v_version_version_updated_at_idx" ON "_contests_v" USING btree ("version_updated_at");
  CREATE INDEX "_contests_v_version_version_created_at_idx" ON "_contests_v" USING btree ("version_created_at");
  CREATE INDEX "_contests_v_version_version__status_idx" ON "_contests_v" USING btree ("version__status");
  CREATE INDEX "_contests_v_created_at_idx" ON "_contests_v" USING btree ("created_at");
  CREATE INDEX "_contests_v_updated_at_idx" ON "_contests_v" USING btree ("updated_at");
  CREATE INDEX "_contests_v_snapshot_idx" ON "_contests_v" USING btree ("snapshot");
  CREATE INDEX "_contests_v_published_locale_idx" ON "_contests_v" USING btree ("published_locale");
  CREATE INDEX "_contests_v_latest_idx" ON "_contests_v" USING btree ("latest");
  CREATE INDEX "_contests_v_version_version_slug_idx" ON "_contests_v_locales" USING btree ("version_slug","_locale");
  CREATE INDEX "_contests_v_version_version_title_idx" ON "_contests_v_locales" USING btree ("version_title","_locale");
  CREATE UNIQUE INDEX "_contests_v_locales_locale_parent_id_unique" ON "_contests_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_contests_v_locales_parent_id_idx" ON "_contests_v_locales" USING btree ("_parent_id");
  CREATE INDEX "contest_votes_contest_idx" ON "contest_votes" USING btree ("contest_id");
  CREATE INDEX "contest_votes_upload_idx" ON "contest_votes" USING btree ("upload_id");
  CREATE INDEX "contest_votes_user_idx" ON "contest_votes" USING btree ("user_id");
  CREATE INDEX "contest_votes_updated_at_idx" ON "contest_votes" USING btree ("updated_at");
  CREATE INDEX "contest_votes_created_at_idx" ON "contest_votes" USING btree ("created_at");
  CREATE UNIQUE INDEX "contest_user_idx" ON "contest_votes" USING btree ("contest_id","user_id");
  CREATE UNIQUE INDEX "fan_of_month_month_idx" ON "fan_of_month" USING btree ("month");
  CREATE INDEX "fan_of_month_user_idx" ON "fan_of_month" USING btree ("user_id");
  CREATE INDEX "fan_of_month_updated_at_idx" ON "fan_of_month" USING btree ("updated_at");
  CREATE INDEX "fan_of_month_created_at_idx" ON "fan_of_month" USING btree ("created_at");
  CREATE UNIQUE INDEX "fan_of_month_locales_locale_parent_id_unique" ON "fan_of_month_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "fan_of_month_locales_parent_id_idx" ON "fan_of_month_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "badges_code_idx" ON "badges" USING btree ("code");
  CREATE INDEX "badges_icon_idx" ON "badges" USING btree ("icon_id");
  CREATE INDEX "badges_rarity_idx" ON "badges" USING btree ("rarity");
  CREATE INDEX "badges_is_secret_idx" ON "badges" USING btree ("is_secret");
  CREATE INDEX "badges_is_active_idx" ON "badges" USING btree ("is_active");
  CREATE INDEX "badges_updated_at_idx" ON "badges" USING btree ("updated_at");
  CREATE INDEX "badges_created_at_idx" ON "badges" USING btree ("created_at");
  CREATE INDEX "badges_title_idx" ON "badges_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "badges_locales_locale_parent_id_unique" ON "badges_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "badges_locales_parent_id_idx" ON "badges_locales" USING btree ("_parent_id");
  CREATE INDEX "user_badges_badge_idx" ON "user_badges" USING btree ("badge_id");
  CREATE INDEX "user_badges_user_idx" ON "user_badges" USING btree ("user_id");
  CREATE INDEX "user_badges_awarded_at_idx" ON "user_badges" USING btree ("awarded_at");
  CREATE INDEX "user_badges_awarded_by_idx" ON "user_badges" USING btree ("awarded_by_id");
  CREATE INDEX "user_badges_pinned_position_idx" ON "user_badges" USING btree ("pinned_position");
  CREATE INDEX "user_badges_updated_at_idx" ON "user_badges" USING btree ("updated_at");
  CREATE INDEX "user_badges_created_at_idx" ON "user_badges" USING btree ("created_at");
  CREATE UNIQUE INDEX "badge_user_idx" ON "user_badges" USING btree ("badge_id","user_id");
  CREATE INDEX "xp_events_user_idx" ON "xp_events" USING btree ("user_id");
  CREATE INDEX "xp_events_type_idx" ON "xp_events" USING btree ("type");
  CREATE INDEX "xp_events_amount_idx" ON "xp_events" USING btree ("amount");
  CREATE INDEX "xp_events_subject_collection_idx" ON "xp_events" USING btree ("subject_collection");
  CREATE INDEX "xp_events_subject_id_idx" ON "xp_events" USING btree ("subject_id");
  CREATE INDEX "xp_events_updated_at_idx" ON "xp_events" USING btree ("updated_at");
  CREATE INDEX "xp_events_created_at_idx" ON "xp_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_type_subjectCollection_subjectId_idx" ON "xp_events" USING btree ("user_id","type","subject_collection","subject_id");
  CREATE INDEX "reports_reporter_idx" ON "reports" USING btree ("reporter_id");
  CREATE INDEX "reports_target_collection_idx" ON "reports" USING btree ("target_collection");
  CREATE INDEX "reports_target_id_idx" ON "reports" USING btree ("target_id");
  CREATE INDEX "reports_reason_idx" ON "reports" USING btree ("reason");
  CREATE INDEX "reports_status_idx" ON "reports" USING btree ("status");
  CREATE INDEX "reports_handled_by_idx" ON "reports" USING btree ("handled_by_id");
  CREATE INDEX "reports_handled_at_idx" ON "reports" USING btree ("handled_at");
  CREATE INDEX "reports_priority_idx" ON "reports" USING btree ("priority");
  CREATE INDEX "reports_updated_at_idx" ON "reports" USING btree ("updated_at");
  CREATE INDEX "reports_created_at_idx" ON "reports" USING btree ("created_at");
  CREATE INDEX "moderation_actions_moderator_idx" ON "moderation_actions" USING btree ("moderator_id");
  CREATE INDEX "moderation_actions_target_user_idx" ON "moderation_actions" USING btree ("target_user_id");
  CREATE INDEX "moderation_actions_target_collection_idx" ON "moderation_actions" USING btree ("target_collection");
  CREATE INDEX "moderation_actions_target_id_idx" ON "moderation_actions" USING btree ("target_id");
  CREATE INDEX "moderation_actions_action_idx" ON "moderation_actions" USING btree ("action");
  CREATE INDEX "moderation_actions_duration_minutes_idx" ON "moderation_actions" USING btree ("duration_minutes");
  CREATE INDEX "moderation_actions_updated_at_idx" ON "moderation_actions" USING btree ("updated_at");
  CREATE INDEX "moderation_actions_created_at_idx" ON "moderation_actions" USING btree ("created_at");
  CREATE INDEX "appeals_user_idx" ON "appeals" USING btree ("user_id");
  CREATE INDEX "appeals_action_idx" ON "appeals" USING btree ("action_id");
  CREATE INDEX "appeals_status_idx" ON "appeals" USING btree ("status");
  CREATE INDEX "appeals_decided_by_idx" ON "appeals" USING btree ("decided_by_id");
  CREATE INDEX "appeals_updated_at_idx" ON "appeals" USING btree ("updated_at");
  CREATE INDEX "appeals_created_at_idx" ON "appeals" USING btree ("created_at");
  CREATE INDEX "word_filters_locale_idx" ON "word_filters" USING btree ("locale");
  CREATE INDEX "word_filters_pattern_idx" ON "word_filters" USING btree ("pattern");
  CREATE INDEX "word_filters_kind_idx" ON "word_filters" USING btree ("kind");
  CREATE INDEX "word_filters_severity_idx" ON "word_filters" USING btree ("severity");
  CREATE INDEX "word_filters_category_idx" ON "word_filters" USING btree ("category");
  CREATE INDEX "word_filters_updated_at_idx" ON "word_filters" USING btree ("updated_at");
  CREATE INDEX "word_filters_created_at_idx" ON "word_filters" USING btree ("created_at");
  CREATE INDEX "notification_prefs_user_idx" ON "notification_prefs" USING btree ("user_id");
  CREATE INDEX "notification_prefs_channel_idx" ON "notification_prefs" USING btree ("channel");
  CREATE INDEX "notification_prefs_type_idx" ON "notification_prefs" USING btree ("type");
  CREATE INDEX "notification_prefs_enabled_idx" ON "notification_prefs" USING btree ("enabled");
  CREATE INDEX "notification_prefs_quiet_from_idx" ON "notification_prefs" USING btree ("quiet_from");
  CREATE INDEX "notification_prefs_quiet_to_idx" ON "notification_prefs" USING btree ("quiet_to");
  CREATE INDEX "notification_prefs_updated_at_idx" ON "notification_prefs" USING btree ("updated_at");
  CREATE INDEX "notification_prefs_created_at_idx" ON "notification_prefs" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_channel_type_idx" ON "notification_prefs" USING btree ("user_id","channel","type");
  CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id");
  CREATE INDEX "notifications_type_idx" ON "notifications" USING btree ("type");
  CREATE INDEX "notifications_read_at_idx" ON "notifications" USING btree ("read_at");
  CREATE INDEX "notifications_group_key_idx" ON "notifications" USING btree ("group_key");
  CREATE INDEX "notifications_updated_at_idx" ON "notifications" USING btree ("updated_at");
  CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");
  CREATE INDEX "notification_deliveries_notification_idx" ON "notification_deliveries" USING btree ("notification_id");
  CREATE INDEX "notification_deliveries_channel_idx" ON "notification_deliveries" USING btree ("channel");
  CREATE INDEX "notification_deliveries_status_idx" ON "notification_deliveries" USING btree ("status");
  CREATE INDEX "notification_deliveries_updated_at_idx" ON "notification_deliveries" USING btree ("updated_at");
  CREATE INDEX "notification_deliveries_created_at_idx" ON "notification_deliveries" USING btree ("created_at");
  CREATE UNIQUE INDEX "telegram_links_user_idx" ON "telegram_links" USING btree ("user_id");
  CREATE UNIQUE INDEX "telegram_links_chat_id_idx" ON "telegram_links" USING btree ("chat_id");
  CREATE INDEX "telegram_links_linked_at_idx" ON "telegram_links" USING btree ("linked_at");
  CREATE UNIQUE INDEX "telegram_links_token_hash_idx" ON "telegram_links" USING btree ("token_hash");
  CREATE INDEX "telegram_links_token_expires_at_idx" ON "telegram_links" USING btree ("token_expires_at");
  CREATE INDEX "telegram_links_updated_at_idx" ON "telegram_links" USING btree ("updated_at");
  CREATE INDEX "telegram_links_created_at_idx" ON "telegram_links" USING btree ("created_at");
  CREATE INDEX "announcements_channels_order_idx" ON "announcements_channels" USING btree ("order");
  CREATE INDEX "announcements_channels_parent_idx" ON "announcements_channels" USING btree ("parent_id");
  CREATE INDEX "announcements_channels_value_idx" ON "announcements_channels" USING btree ("value");
  CREATE INDEX "announcements_starts_at_idx" ON "announcements" USING btree ("starts_at");
  CREATE INDEX "announcements_ends_at_idx" ON "announcements" USING btree ("ends_at");
  CREATE INDEX "announcements_audience_idx" ON "announcements" USING btree ("audience");
  CREATE INDEX "announcements_published_at_idx" ON "announcements" USING btree ("published_at");
  CREATE INDEX "announcements_min_level_idx" ON "announcements" USING btree ("min_level");
  CREATE INDEX "announcements_updated_at_idx" ON "announcements" USING btree ("updated_at");
  CREATE INDEX "announcements_created_at_idx" ON "announcements" USING btree ("created_at");
  CREATE INDEX "announcements__status_idx" ON "announcements" USING btree ("_status");
  CREATE INDEX "announcements_title_idx" ON "announcements_locales" USING btree ("title","_locale");
  CREATE UNIQUE INDEX "announcements_locales_locale_parent_id_unique" ON "announcements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "announcements_locales_parent_id_idx" ON "announcements_locales" USING btree ("_parent_id");
  CREATE INDEX "_announcements_v_version_channels_order_idx" ON "_announcements_v_version_channels" USING btree ("order");
  CREATE INDEX "_announcements_v_version_channels_parent_idx" ON "_announcements_v_version_channels" USING btree ("parent_id");
  CREATE INDEX "_announcements_v_version_channels_value_idx" ON "_announcements_v_version_channels" USING btree ("value");
  CREATE INDEX "_announcements_v_parent_idx" ON "_announcements_v" USING btree ("parent_id");
  CREATE INDEX "_announcements_v_version_version_starts_at_idx" ON "_announcements_v" USING btree ("version_starts_at");
  CREATE INDEX "_announcements_v_version_version_ends_at_idx" ON "_announcements_v" USING btree ("version_ends_at");
  CREATE INDEX "_announcements_v_version_version_audience_idx" ON "_announcements_v" USING btree ("version_audience");
  CREATE INDEX "_announcements_v_version_version_published_at_idx" ON "_announcements_v" USING btree ("version_published_at");
  CREATE INDEX "_announcements_v_version_version_min_level_idx" ON "_announcements_v" USING btree ("version_min_level");
  CREATE INDEX "_announcements_v_version_version_updated_at_idx" ON "_announcements_v" USING btree ("version_updated_at");
  CREATE INDEX "_announcements_v_version_version_created_at_idx" ON "_announcements_v" USING btree ("version_created_at");
  CREATE INDEX "_announcements_v_version_version__status_idx" ON "_announcements_v" USING btree ("version__status");
  CREATE INDEX "_announcements_v_created_at_idx" ON "_announcements_v" USING btree ("created_at");
  CREATE INDEX "_announcements_v_updated_at_idx" ON "_announcements_v" USING btree ("updated_at");
  CREATE INDEX "_announcements_v_snapshot_idx" ON "_announcements_v" USING btree ("snapshot");
  CREATE INDEX "_announcements_v_published_locale_idx" ON "_announcements_v" USING btree ("published_locale");
  CREATE INDEX "_announcements_v_latest_idx" ON "_announcements_v" USING btree ("latest");
  CREATE INDEX "_announcements_v_version_version_title_idx" ON "_announcements_v_locales" USING btree ("version_title","_locale");
  CREATE UNIQUE INDEX "_announcements_v_locales_locale_parent_id_unique" ON "_announcements_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_announcements_v_locales_parent_id_idx" ON "_announcements_v_locales" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "site_settings_social_links_order_idx" ON "site_settings_social_links" USING btree ("_order");
  CREATE INDEX "site_settings_social_links_parent_id_idx" ON "site_settings_social_links" USING btree ("_parent_id");
  CREATE INDEX "site_settings_social_links_url_idx" ON "site_settings_social_links" USING btree ("url");
  CREATE INDEX "site_settings_social_links_label_idx" ON "site_settings_social_links_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "site_settings_social_links_locales_locale_parent_id_unique" ON "site_settings_social_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_social_links_locales_parent_id_idx" ON "site_settings_social_links_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_contact_emails_order_idx" ON "site_settings_contact_emails" USING btree ("_order");
  CREATE INDEX "site_settings_contact_emails_parent_id_idx" ON "site_settings_contact_emails" USING btree ("_parent_id");
  CREATE INDEX "site_settings_contact_emails_email_idx" ON "site_settings_contact_emails" USING btree ("email");
  CREATE INDEX "site_settings_contact_emails_label_idx" ON "site_settings_contact_emails_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "site_settings_contact_emails_locales_locale_parent_id_unique" ON "site_settings_contact_emails_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_contact_emails_locales_parent_id_idx" ON "site_settings_contact_emails_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_media_kit_numbers_order_idx" ON "site_settings_media_kit_numbers" USING btree ("_order");
  CREATE INDEX "site_settings_media_kit_numbers_parent_id_idx" ON "site_settings_media_kit_numbers" USING btree ("_parent_id");
  CREATE INDEX "site_settings_media_kit_numbers_value_idx" ON "site_settings_media_kit_numbers" USING btree ("value");
  CREATE INDEX "site_settings_media_kit_numbers_measured_at_idx" ON "site_settings_media_kit_numbers" USING btree ("measured_at");
  CREATE INDEX "site_settings_media_kit_numbers_label_idx" ON "site_settings_media_kit_numbers_locales" USING btree ("label","_locale");
  CREATE UNIQUE INDEX "site_settings_media_kit_numbers_locales_locale_parent_id_uni" ON "site_settings_media_kit_numbers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_settings_media_kit_numbers_locales_parent_id_idx" ON "site_settings_media_kit_numbers_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_feature_overrides_order_idx" ON "site_settings_feature_overrides" USING btree ("_order");
  CREATE INDEX "site_settings_feature_overrides_parent_id_idx" ON "site_settings_feature_overrides" USING btree ("_parent_id");
  CREATE INDEX "site_settings_feature_overrides_feature_idx" ON "site_settings_feature_overrides" USING btree ("feature");
  CREATE INDEX "site_settings_feature_overrides_enabled_idx" ON "site_settings_feature_overrides" USING btree ("enabled");
  ALTER TABLE "users" ADD CONSTRAINT "users_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_social_accounts_fk" FOREIGN KEY ("social_accounts_id") REFERENCES "public"."social_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_private_media_fk" FOREIGN KEY ("private_media_id") REFERENCES "public"."private_media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tracks_fk" FOREIGN KEY ("tracks_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_videos_fk" FOREIGN KEY ("videos_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gallery_albums_fk" FOREIGN KEY ("gallery_albums_id") REFERENCES "public"."gallery_albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gallery_items_fk" FOREIGN KEY ("gallery_items_id") REFERENCES "public"."gallery_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_event_attendance_fk" FOREIGN KEY ("event_attendance_id") REFERENCES "public"."event_attendance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ticket_codes_fk" FOREIGN KEY ("ticket_codes_id") REFERENCES "public"."ticket_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_categories_fk" FOREIGN KEY ("post_categories_id") REFERENCES "public"."post_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_faqs_fk" FOREIGN KEY ("faqs_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reels_fk" FOREIGN KEY ("reels_id") REFERENCES "public"."reels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_waitlist_fk" FOREIGN KEY ("course_waitlist_id") REFERENCES "public"."course_waitlist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_enrollments_fk" FOREIGN KEY ("course_enrollments_id") REFERENCES "public"."course_enrollments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plans_fk" FOREIGN KEY ("plans_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscriptions_fk" FOREIGN KEY ("subscriptions_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_promo_codes_fk" FOREIGN KEY ("promo_codes_id") REFERENCES "public"."promo_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gift_subscriptions_fk" FOREIGN KEY ("gift_subscriptions_id") REFERENCES "public"."gift_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_webhook_events_fk" FOREIGN KEY ("webhook_events_id") REFERENCES "public"."webhook_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_carts_fk" FOREIGN KEY ("carts_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_reservations_fk" FOREIGN KEY ("stock_reservations_id") REFERENCES "public"."stock_reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ad_requests_fk" FOREIGN KEY ("ad_requests_id") REFERENCES "public"."ad_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_page_views_fk" FOREIGN KEY ("page_views_id") REFERENCES "public"."page_views"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_short_links_fk" FOREIGN KEY ("short_links_id") REFERENCES "public"."short_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_forum_categories_fk" FOREIGN KEY ("forum_categories_id") REFERENCES "public"."forum_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_threads_fk" FOREIGN KEY ("threads_id") REFERENCES "public"."threads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_forum_fk" FOREIGN KEY ("posts_forum_id") REFERENCES "public"."posts_forum"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_post_revisions_fk" FOREIGN KEY ("post_revisions_id") REFERENCES "public"."post_revisions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reactions_fk" FOREIGN KEY ("reactions_id") REFERENCES "public"."reactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_thread_subscriptions_fk" FOREIGN KEY ("thread_subscriptions_id") REFERENCES "public"."thread_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mentions_fk" FOREIGN KEY ("mentions_id") REFERENCES "public"."mentions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_favorites_fk" FOREIGN KEY ("favorites_id") REFERENCES "public"."favorites"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fan_uploads_fk" FOREIGN KEY ("fan_uploads_id") REFERENCES "public"."fan_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contests_fk" FOREIGN KEY ("contests_id") REFERENCES "public"."contests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contest_votes_fk" FOREIGN KEY ("contest_votes_id") REFERENCES "public"."contest_votes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fan_of_month_fk" FOREIGN KEY ("fan_of_month_id") REFERENCES "public"."fan_of_month"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_badges_fk" FOREIGN KEY ("badges_id") REFERENCES "public"."badges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_badges_fk" FOREIGN KEY ("user_badges_id") REFERENCES "public"."user_badges"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_xp_events_fk" FOREIGN KEY ("xp_events_id") REFERENCES "public"."xp_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reports_fk" FOREIGN KEY ("reports_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_moderation_actions_fk" FOREIGN KEY ("moderation_actions_id") REFERENCES "public"."moderation_actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_appeals_fk" FOREIGN KEY ("appeals_id") REFERENCES "public"."appeals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_word_filters_fk" FOREIGN KEY ("word_filters_id") REFERENCES "public"."word_filters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notification_prefs_fk" FOREIGN KEY ("notification_prefs_id") REFERENCES "public"."notification_prefs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notifications_fk" FOREIGN KEY ("notifications_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notification_deliveries_fk" FOREIGN KEY ("notification_deliveries_id") REFERENCES "public"."notification_deliveries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_telegram_links_fk" FOREIGN KEY ("telegram_links_id") REFERENCES "public"."telegram_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_announcements_fk" FOREIGN KEY ("announcements_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "users_nickname_idx" ON "users" USING btree ("nickname");
  CREATE INDEX "users_name_idx" ON "users" USING btree ("name");
  CREATE UNIQUE INDEX "users_telegram_id_idx" ON "users" USING btree ("telegram_id");
  CREATE INDEX "users_telegram_username_idx" ON "users" USING btree ("telegram_username");
  CREATE INDEX "users_avatar_idx" ON "users" USING btree ("avatar_id");
  CREATE INDEX "users_birth_year_idx" ON "users" USING btree ("birth_year");
  CREATE INDEX "users_timezone_idx" ON "users" USING btree ("timezone");
  CREATE INDEX "users_xp_idx" ON "users" USING btree ("xp");
  CREATE INDEX "users_level_idx" ON "users" USING btree ("level");
  CREATE INDEX "users_consent_pd_at_idx" ON "users" USING btree ("consent_pd_at");
  CREATE INDEX "users_consent_rules_at_idx" ON "users" USING btree ("consent_rules_at");
  CREATE INDEX "users_adult_confirmed_at_idx" ON "users" USING btree ("adult_confirmed_at");
  CREATE INDEX "users_consent_pd_version_idx" ON "users" USING btree ("consent_pd_version");
  CREATE INDEX "users_consent_rules_version_idx" ON "users" USING btree ("consent_rules_version");
  CREATE INDEX "users_last_seen_at_idx" ON "users" USING btree ("last_seen_at");
  CREATE INDEX "users_banned_at_idx" ON "users" USING btree ("banned_at");
  CREATE INDEX "users_shadow_banned_at_idx" ON "users" USING btree ("shadow_banned_at");
  CREATE INDEX "users_muted_until_idx" ON "users" USING btree ("muted_until");
  CREATE INDEX "users_privacy_privacy_public_profile_idx" ON "users" USING btree ("privacy_public_profile");
  CREATE INDEX "users_privacy_privacy_show_badges_idx" ON "users" USING btree ("privacy_show_badges");
  CREATE INDEX "users_privacy_privacy_show_uploads_idx" ON "users" USING btree ("privacy_show_uploads");
  CREATE INDEX "users_privacy_privacy_show_city_idx" ON "users" USING btree ("privacy_show_city");
  CREATE INDEX "users_city_idx" ON "users" USING btree ("city");
  CREATE INDEX "users_country_code_idx" ON "users" USING btree ("country_code");
  CREATE UNIQUE INDEX "users_member_number_idx" ON "users" USING btree ("member_number");
  CREATE INDEX "users_deleted_at_idx" ON "users" USING btree ("deleted_at");
  CREATE INDEX "users_currency_idx" ON "users" USING btree ("currency");
  CREATE INDEX "media_blurhash_idx" ON "media" USING btree ("blurhash");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "media" USING btree ("sizes_card_filename");
  CREATE INDEX "media_sizes_hero_sizes_hero_filename_idx" ON "media" USING btree ("sizes_hero_filename");
  CREATE INDEX "media_alt_idx" ON "media_locales" USING btree ("alt","_locale");
  CREATE UNIQUE INDEX "pages_key_idx" ON "pages" USING btree ("key");
  CREATE INDEX "pages_published_at_idx" ON "pages" USING btree ("published_at");
  CREATE INDEX "pages_min_level_idx" ON "pages" USING btree ("min_level");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "pages_title_idx" ON "pages_locales" USING btree ("title","_locale");
  CREATE INDEX "pages_seo_title_idx" ON "pages_locales" USING btree ("seo_title","_locale");
  CREATE INDEX "payload_locked_documents_rels_social_accounts_id_idx" ON "payload_locked_documents_rels" USING btree ("social_accounts_id");
  CREATE INDEX "payload_locked_documents_rels_private_media_id_idx" ON "payload_locked_documents_rels" USING btree ("private_media_id");
  CREATE INDEX "payload_locked_documents_rels_albums_id_idx" ON "payload_locked_documents_rels" USING btree ("albums_id");
  CREATE INDEX "payload_locked_documents_rels_tracks_id_idx" ON "payload_locked_documents_rels" USING btree ("tracks_id");
  CREATE INDEX "payload_locked_documents_rels_videos_id_idx" ON "payload_locked_documents_rels" USING btree ("videos_id");
  CREATE INDEX "payload_locked_documents_rels_gallery_albums_id_idx" ON "payload_locked_documents_rels" USING btree ("gallery_albums_id");
  CREATE INDEX "payload_locked_documents_rels_gallery_items_id_idx" ON "payload_locked_documents_rels" USING btree ("gallery_items_id");
  CREATE INDEX "payload_locked_documents_rels_events_id_idx" ON "payload_locked_documents_rels" USING btree ("events_id");
  CREATE INDEX "payload_locked_documents_rels_event_attendance_id_idx" ON "payload_locked_documents_rels" USING btree ("event_attendance_id");
  CREATE INDEX "payload_locked_documents_rels_ticket_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("ticket_codes_id");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_post_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("post_categories_id");
  CREATE INDEX "payload_locked_documents_rels_news_id_idx" ON "payload_locked_documents_rels" USING btree ("news_id");
  CREATE INDEX "payload_locked_documents_rels_faqs_id_idx" ON "payload_locked_documents_rels" USING btree ("faqs_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_locked_documents_rels_reels_id_idx" ON "payload_locked_documents_rels" USING btree ("reels_id");
  CREATE INDEX "payload_locked_documents_rels_courses_id_idx" ON "payload_locked_documents_rels" USING btree ("courses_id");
  CREATE INDEX "payload_locked_documents_rels_course_waitlist_id_idx" ON "payload_locked_documents_rels" USING btree ("course_waitlist_id");
  CREATE INDEX "payload_locked_documents_rels_course_enrollments_id_idx" ON "payload_locked_documents_rels" USING btree ("course_enrollments_id");
  CREATE INDEX "payload_locked_documents_rels_plans_id_idx" ON "payload_locked_documents_rels" USING btree ("plans_id");
  CREATE INDEX "payload_locked_documents_rels_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("payments_id");
  CREATE INDEX "payload_locked_documents_rels_promo_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("promo_codes_id");
  CREATE INDEX "payload_locked_documents_rels_gift_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("gift_subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_webhook_events_id_idx" ON "payload_locked_documents_rels" USING btree ("webhook_events_id");
  CREATE INDEX "payload_locked_documents_rels_product_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("product_categories_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_carts_id_idx" ON "payload_locked_documents_rels" USING btree ("carts_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");
  CREATE INDEX "payload_locked_documents_rels_stock_reservations_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_reservations_id");
  CREATE INDEX "payload_locked_documents_rels_ad_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("ad_requests_id");
  CREATE INDEX "payload_locked_documents_rels_page_views_id_idx" ON "payload_locked_documents_rels" USING btree ("page_views_id");
  CREATE INDEX "payload_locked_documents_rels_short_links_id_idx" ON "payload_locked_documents_rels" USING btree ("short_links_id");
  CREATE INDEX "payload_locked_documents_rels_forum_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("forum_categories_id");
  CREATE INDEX "payload_locked_documents_rels_threads_id_idx" ON "payload_locked_documents_rels" USING btree ("threads_id");
  CREATE INDEX "payload_locked_documents_rels_posts_forum_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_forum_id");
  CREATE INDEX "payload_locked_documents_rels_post_revisions_id_idx" ON "payload_locked_documents_rels" USING btree ("post_revisions_id");
  CREATE INDEX "payload_locked_documents_rels_reactions_id_idx" ON "payload_locked_documents_rels" USING btree ("reactions_id");
  CREATE INDEX "payload_locked_documents_rels_thread_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("thread_subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_mentions_id_idx" ON "payload_locked_documents_rels" USING btree ("mentions_id");
  CREATE INDEX "payload_locked_documents_rels_favorites_id_idx" ON "payload_locked_documents_rels" USING btree ("favorites_id");
  CREATE INDEX "payload_locked_documents_rels_fan_uploads_id_idx" ON "payload_locked_documents_rels" USING btree ("fan_uploads_id");
  CREATE INDEX "payload_locked_documents_rels_contests_id_idx" ON "payload_locked_documents_rels" USING btree ("contests_id");
  CREATE INDEX "payload_locked_documents_rels_contest_votes_id_idx" ON "payload_locked_documents_rels" USING btree ("contest_votes_id");
  CREATE INDEX "payload_locked_documents_rels_fan_of_month_id_idx" ON "payload_locked_documents_rels" USING btree ("fan_of_month_id");
  CREATE INDEX "payload_locked_documents_rels_badges_id_idx" ON "payload_locked_documents_rels" USING btree ("badges_id");
  CREATE INDEX "payload_locked_documents_rels_user_badges_id_idx" ON "payload_locked_documents_rels" USING btree ("user_badges_id");
  CREATE INDEX "payload_locked_documents_rels_xp_events_id_idx" ON "payload_locked_documents_rels" USING btree ("xp_events_id");
  CREATE INDEX "payload_locked_documents_rels_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("reports_id");
  CREATE INDEX "payload_locked_documents_rels_moderation_actions_id_idx" ON "payload_locked_documents_rels" USING btree ("moderation_actions_id");
  CREATE INDEX "payload_locked_documents_rels_appeals_id_idx" ON "payload_locked_documents_rels" USING btree ("appeals_id");
  CREATE INDEX "payload_locked_documents_rels_word_filters_id_idx" ON "payload_locked_documents_rels" USING btree ("word_filters_id");
  CREATE INDEX "payload_locked_documents_rels_notification_prefs_id_idx" ON "payload_locked_documents_rels" USING btree ("notification_prefs_id");
  CREATE INDEX "payload_locked_documents_rels_notifications_id_idx" ON "payload_locked_documents_rels" USING btree ("notifications_id");
  CREATE INDEX "payload_locked_documents_rels_notification_deliveries_id_idx" ON "payload_locked_documents_rels" USING btree ("notification_deliveries_id");
  CREATE INDEX "payload_locked_documents_rels_telegram_links_id_idx" ON "payload_locked_documents_rels" USING btree ("telegram_links_id");
  CREATE INDEX "payload_locked_documents_rels_announcements_id_idx" ON "payload_locked_documents_rels" USING btree ("announcements_id");
  CREATE INDEX "site_settings_site_title_idx" ON "site_settings_locales" USING btree ("site_title","_locale");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "social_accounts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "private_media" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "private_media_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "albums_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "albums" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "albums_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_albums_v_version_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_albums_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_albums_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tracks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tracks_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_tracks_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_tracks_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "videos_chapters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "videos_chapters_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "videos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "videos_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_videos_v_version_chapters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_videos_v_version_chapters_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_videos_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_videos_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_albums" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_albums_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gallery_albums_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gallery_albums_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_items_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gallery_items_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gallery_items_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_gallery_items_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "events_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_events_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_events_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "event_attendance" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ticket_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_tags_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_posts_v_version_tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_posts_v_version_tags_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_posts_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_posts_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_categories_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_post_categories_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_post_categories_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_news_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_news_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_hero" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_reels_field" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_manifesto" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_audience_checklist_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_stats_row_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_stats_row" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_film_strip" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_episode_carousel" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_column_list_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_column_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_chat_f_a_q" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_viewfinder_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_video_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_divider" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_hero" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_reels_field" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_manifesto" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_audience_checklist_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_stats_row_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_stats_row" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_film_strip" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_episode_carousel" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_column_list_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_column_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_chat_f_a_q" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_viewfinder_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_video_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_divider" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_version_available_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faqs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faqs_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faqs_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faqs_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "redirects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reels_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reels_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_reels_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_reels_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_reels_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_episodes_lessons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_episodes_lessons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_episodes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_episodes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_audience_checklist_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_outcomes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_outcomes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_testimonials" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_testimonials_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs_features" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs_features_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs_installment_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_tariffs_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_annotations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_annotations_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_hero" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_reels_field" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_manifesto" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_audience_checklist_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_stats_row_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_stats_row" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_film_strip" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_episode_carousel" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_column_list_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_column_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_chat_f_a_q" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_viewfinder_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_video_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_blocks_divider" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_episodes_lessons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_episodes_lessons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_episodes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_episodes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_audience_checklist_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_outcomes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_outcomes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_testimonials" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_testimonials_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs_features" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs_features_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs_installment_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_tariffs_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_annotations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_version_annotations_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_hero" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_reels_field" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_manifesto" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_audience_checklist_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_audience_checklist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_stats_row_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_stats_row" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_film_strip" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_episode_carousel" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_column_list_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_column_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_chat_f_a_q" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_viewfinder_c_t_a" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_rich_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_video_embed" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_blocks_divider" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_courses_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_waitlist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_enrollments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plans_perks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plans_perks_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plans_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plans_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "promo_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gift_subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "webhook_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_categories_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_product_categories_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_product_categories_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_variants_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_variants_options_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_variants" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_variants_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_variants_options_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_variants" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "carts_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "carts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_reservations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ad_requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "page_views" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "short_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "forum_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "forum_categories_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_forum_categories_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_forum_categories_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "threads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "posts_forum" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "post_revisions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "thread_subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "mentions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "favorites" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fan_uploads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fan_uploads_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "contests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "contests_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_contests_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_contests_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "contest_votes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fan_of_month" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fan_of_month_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "badges" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "badges_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "user_badges" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "xp_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "moderation_actions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "appeals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "word_filters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "notification_prefs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "notifications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "notification_deliveries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "telegram_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements_channels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v_version_channels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_social_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_social_links_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_contact_emails" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_contact_emails_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_media_kit_numbers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_media_kit_numbers_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_settings_feature_overrides" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "social_accounts" CASCADE;
  DROP TABLE "private_media" CASCADE;
  DROP TABLE "private_media_locales" CASCADE;
  DROP TABLE "albums_links" CASCADE;
  DROP TABLE "albums" CASCADE;
  DROP TABLE "albums_locales" CASCADE;
  DROP TABLE "_albums_v_version_links" CASCADE;
  DROP TABLE "_albums_v" CASCADE;
  DROP TABLE "_albums_v_locales" CASCADE;
  DROP TABLE "tracks" CASCADE;
  DROP TABLE "tracks_locales" CASCADE;
  DROP TABLE "_tracks_v" CASCADE;
  DROP TABLE "_tracks_v_locales" CASCADE;
  DROP TABLE "videos_chapters" CASCADE;
  DROP TABLE "videos_chapters_locales" CASCADE;
  DROP TABLE "videos" CASCADE;
  DROP TABLE "videos_locales" CASCADE;
  DROP TABLE "_videos_v_version_chapters" CASCADE;
  DROP TABLE "_videos_v_version_chapters_locales" CASCADE;
  DROP TABLE "_videos_v" CASCADE;
  DROP TABLE "_videos_v_locales" CASCADE;
  DROP TABLE "gallery_albums" CASCADE;
  DROP TABLE "gallery_albums_locales" CASCADE;
  DROP TABLE "_gallery_albums_v" CASCADE;
  DROP TABLE "_gallery_albums_v_locales" CASCADE;
  DROP TABLE "gallery_items" CASCADE;
  DROP TABLE "gallery_items_locales" CASCADE;
  DROP TABLE "gallery_items_rels" CASCADE;
  DROP TABLE "_gallery_items_v" CASCADE;
  DROP TABLE "_gallery_items_v_locales" CASCADE;
  DROP TABLE "_gallery_items_v_rels" CASCADE;
  DROP TABLE "events" CASCADE;
  DROP TABLE "events_locales" CASCADE;
  DROP TABLE "_events_v" CASCADE;
  DROP TABLE "_events_v_locales" CASCADE;
  DROP TABLE "event_attendance" CASCADE;
  DROP TABLE "ticket_codes" CASCADE;
  DROP TABLE "posts_tags" CASCADE;
  DROP TABLE "posts_tags_locales" CASCADE;
  DROP TABLE "posts" CASCADE;
  DROP TABLE "posts_locales" CASCADE;
  DROP TABLE "_posts_v_version_tags" CASCADE;
  DROP TABLE "_posts_v_version_tags_locales" CASCADE;
  DROP TABLE "_posts_v" CASCADE;
  DROP TABLE "_posts_v_locales" CASCADE;
  DROP TABLE "post_categories" CASCADE;
  DROP TABLE "post_categories_locales" CASCADE;
  DROP TABLE "_post_categories_v" CASCADE;
  DROP TABLE "_post_categories_v_locales" CASCADE;
  DROP TABLE "news" CASCADE;
  DROP TABLE "news_locales" CASCADE;
  DROP TABLE "_news_v" CASCADE;
  DROP TABLE "_news_v_locales" CASCADE;
  DROP TABLE "pages_blocks_hero" CASCADE;
  DROP TABLE "pages_blocks_reels_field" CASCADE;
  DROP TABLE "pages_blocks_manifesto" CASCADE;
  DROP TABLE "pages_blocks_audience_checklist_items" CASCADE;
  DROP TABLE "pages_blocks_audience_checklist" CASCADE;
  DROP TABLE "pages_blocks_stats_row_items" CASCADE;
  DROP TABLE "pages_blocks_stats_row" CASCADE;
  DROP TABLE "pages_blocks_film_strip" CASCADE;
  DROP TABLE "pages_blocks_episode_carousel" CASCADE;
  DROP TABLE "pages_blocks_column_list_items" CASCADE;
  DROP TABLE "pages_blocks_column_list" CASCADE;
  DROP TABLE "pages_blocks_plans" CASCADE;
  DROP TABLE "pages_blocks_chat_f_a_q" CASCADE;
  DROP TABLE "pages_blocks_viewfinder_c_t_a" CASCADE;
  DROP TABLE "pages_blocks_rich_text" CASCADE;
  DROP TABLE "pages_blocks_video_embed" CASCADE;
  DROP TABLE "pages_blocks_divider" CASCADE;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_blocks_hero" CASCADE;
  DROP TABLE "_pages_v_blocks_reels_field" CASCADE;
  DROP TABLE "_pages_v_blocks_manifesto" CASCADE;
  DROP TABLE "_pages_v_blocks_audience_checklist_items" CASCADE;
  DROP TABLE "_pages_v_blocks_audience_checklist" CASCADE;
  DROP TABLE "_pages_v_blocks_stats_row_items" CASCADE;
  DROP TABLE "_pages_v_blocks_stats_row" CASCADE;
  DROP TABLE "_pages_v_blocks_film_strip" CASCADE;
  DROP TABLE "_pages_v_blocks_episode_carousel" CASCADE;
  DROP TABLE "_pages_v_blocks_column_list_items" CASCADE;
  DROP TABLE "_pages_v_blocks_column_list" CASCADE;
  DROP TABLE "_pages_v_blocks_plans" CASCADE;
  DROP TABLE "_pages_v_blocks_chat_f_a_q" CASCADE;
  DROP TABLE "_pages_v_blocks_viewfinder_c_t_a" CASCADE;
  DROP TABLE "_pages_v_blocks_rich_text" CASCADE;
  DROP TABLE "_pages_v_blocks_video_embed" CASCADE;
  DROP TABLE "_pages_v_blocks_divider" CASCADE;
  DROP TABLE "_pages_v_version_available_locales" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_locales" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "faqs" CASCADE;
  DROP TABLE "faqs_locales" CASCADE;
  DROP TABLE "_faqs_v" CASCADE;
  DROP TABLE "_faqs_v_locales" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TABLE "reels" CASCADE;
  DROP TABLE "reels_locales" CASCADE;
  DROP TABLE "reels_rels" CASCADE;
  DROP TABLE "_reels_v" CASCADE;
  DROP TABLE "_reels_v_locales" CASCADE;
  DROP TABLE "_reels_v_rels" CASCADE;
  DROP TABLE "courses_episodes_lessons" CASCADE;
  DROP TABLE "courses_episodes_lessons_locales" CASCADE;
  DROP TABLE "courses_episodes" CASCADE;
  DROP TABLE "courses_episodes_locales" CASCADE;
  DROP TABLE "courses_stats" CASCADE;
  DROP TABLE "courses_stats_locales" CASCADE;
  DROP TABLE "courses_audience_checklist" CASCADE;
  DROP TABLE "courses_audience_checklist_locales" CASCADE;
  DROP TABLE "courses_outcomes" CASCADE;
  DROP TABLE "courses_outcomes_locales" CASCADE;
  DROP TABLE "courses_testimonials" CASCADE;
  DROP TABLE "courses_testimonials_locales" CASCADE;
  DROP TABLE "courses_tariffs_features" CASCADE;
  DROP TABLE "courses_tariffs_features_locales" CASCADE;
  DROP TABLE "courses_tariffs_prices" CASCADE;
  DROP TABLE "courses_tariffs_installment_prices" CASCADE;
  DROP TABLE "courses_tariffs" CASCADE;
  DROP TABLE "courses_tariffs_locales" CASCADE;
  DROP TABLE "courses_annotations" CASCADE;
  DROP TABLE "courses_annotations_locales" CASCADE;
  DROP TABLE "courses_blocks_hero" CASCADE;
  DROP TABLE "courses_blocks_reels_field" CASCADE;
  DROP TABLE "courses_blocks_manifesto" CASCADE;
  DROP TABLE "courses_blocks_audience_checklist_items" CASCADE;
  DROP TABLE "courses_blocks_audience_checklist" CASCADE;
  DROP TABLE "courses_blocks_stats_row_items" CASCADE;
  DROP TABLE "courses_blocks_stats_row" CASCADE;
  DROP TABLE "courses_blocks_film_strip" CASCADE;
  DROP TABLE "courses_blocks_episode_carousel" CASCADE;
  DROP TABLE "courses_blocks_column_list_items" CASCADE;
  DROP TABLE "courses_blocks_column_list" CASCADE;
  DROP TABLE "courses_blocks_plans" CASCADE;
  DROP TABLE "courses_blocks_chat_f_a_q" CASCADE;
  DROP TABLE "courses_blocks_viewfinder_c_t_a" CASCADE;
  DROP TABLE "courses_blocks_rich_text" CASCADE;
  DROP TABLE "courses_blocks_video_embed" CASCADE;
  DROP TABLE "courses_blocks_divider" CASCADE;
  DROP TABLE "courses" CASCADE;
  DROP TABLE "courses_locales" CASCADE;
  DROP TABLE "courses_rels" CASCADE;
  DROP TABLE "_courses_v_version_episodes_lessons" CASCADE;
  DROP TABLE "_courses_v_version_episodes_lessons_locales" CASCADE;
  DROP TABLE "_courses_v_version_episodes" CASCADE;
  DROP TABLE "_courses_v_version_episodes_locales" CASCADE;
  DROP TABLE "_courses_v_version_stats" CASCADE;
  DROP TABLE "_courses_v_version_stats_locales" CASCADE;
  DROP TABLE "_courses_v_version_audience_checklist" CASCADE;
  DROP TABLE "_courses_v_version_audience_checklist_locales" CASCADE;
  DROP TABLE "_courses_v_version_outcomes" CASCADE;
  DROP TABLE "_courses_v_version_outcomes_locales" CASCADE;
  DROP TABLE "_courses_v_version_testimonials" CASCADE;
  DROP TABLE "_courses_v_version_testimonials_locales" CASCADE;
  DROP TABLE "_courses_v_version_tariffs_features" CASCADE;
  DROP TABLE "_courses_v_version_tariffs_features_locales" CASCADE;
  DROP TABLE "_courses_v_version_tariffs_prices" CASCADE;
  DROP TABLE "_courses_v_version_tariffs_installment_prices" CASCADE;
  DROP TABLE "_courses_v_version_tariffs" CASCADE;
  DROP TABLE "_courses_v_version_tariffs_locales" CASCADE;
  DROP TABLE "_courses_v_version_annotations" CASCADE;
  DROP TABLE "_courses_v_version_annotations_locales" CASCADE;
  DROP TABLE "_courses_v_blocks_hero" CASCADE;
  DROP TABLE "_courses_v_blocks_reels_field" CASCADE;
  DROP TABLE "_courses_v_blocks_manifesto" CASCADE;
  DROP TABLE "_courses_v_blocks_audience_checklist_items" CASCADE;
  DROP TABLE "_courses_v_blocks_audience_checklist" CASCADE;
  DROP TABLE "_courses_v_blocks_stats_row_items" CASCADE;
  DROP TABLE "_courses_v_blocks_stats_row" CASCADE;
  DROP TABLE "_courses_v_blocks_film_strip" CASCADE;
  DROP TABLE "_courses_v_blocks_episode_carousel" CASCADE;
  DROP TABLE "_courses_v_blocks_column_list_items" CASCADE;
  DROP TABLE "_courses_v_blocks_column_list" CASCADE;
  DROP TABLE "_courses_v_blocks_plans" CASCADE;
  DROP TABLE "_courses_v_blocks_chat_f_a_q" CASCADE;
  DROP TABLE "_courses_v_blocks_viewfinder_c_t_a" CASCADE;
  DROP TABLE "_courses_v_blocks_rich_text" CASCADE;
  DROP TABLE "_courses_v_blocks_video_embed" CASCADE;
  DROP TABLE "_courses_v_blocks_divider" CASCADE;
  DROP TABLE "_courses_v" CASCADE;
  DROP TABLE "_courses_v_locales" CASCADE;
  DROP TABLE "_courses_v_rels" CASCADE;
  DROP TABLE "course_waitlist" CASCADE;
  DROP TABLE "course_enrollments" CASCADE;
  DROP TABLE "plans_perks" CASCADE;
  DROP TABLE "plans_perks_locales" CASCADE;
  DROP TABLE "plans_prices" CASCADE;
  DROP TABLE "plans" CASCADE;
  DROP TABLE "plans_locales" CASCADE;
  DROP TABLE "subscriptions" CASCADE;
  DROP TABLE "payments" CASCADE;
  DROP TABLE "promo_codes" CASCADE;
  DROP TABLE "gift_subscriptions" CASCADE;
  DROP TABLE "webhook_events" CASCADE;
  DROP TABLE "product_categories" CASCADE;
  DROP TABLE "product_categories_locales" CASCADE;
  DROP TABLE "_product_categories_v" CASCADE;
  DROP TABLE "_product_categories_v_locales" CASCADE;
  DROP TABLE "products_prices" CASCADE;
  DROP TABLE "products_variants_options" CASCADE;
  DROP TABLE "products_variants_options_locales" CASCADE;
  DROP TABLE "products_variants" CASCADE;
  DROP TABLE "products" CASCADE;
  DROP TABLE "products_locales" CASCADE;
  DROP TABLE "products_rels" CASCADE;
  DROP TABLE "_products_v_version_prices" CASCADE;
  DROP TABLE "_products_v_version_variants_options" CASCADE;
  DROP TABLE "_products_v_version_variants_options_locales" CASCADE;
  DROP TABLE "_products_v_version_variants" CASCADE;
  DROP TABLE "_products_v" CASCADE;
  DROP TABLE "_products_v_locales" CASCADE;
  DROP TABLE "_products_v_rels" CASCADE;
  DROP TABLE "carts_items" CASCADE;
  DROP TABLE "carts" CASCADE;
  DROP TABLE "orders_items" CASCADE;
  DROP TABLE "orders" CASCADE;
  DROP TABLE "stock_reservations" CASCADE;
  DROP TABLE "ad_requests" CASCADE;
  DROP TABLE "page_views" CASCADE;
  DROP TABLE "short_links" CASCADE;
  DROP TABLE "forum_categories" CASCADE;
  DROP TABLE "forum_categories_locales" CASCADE;
  DROP TABLE "_forum_categories_v" CASCADE;
  DROP TABLE "_forum_categories_v_locales" CASCADE;
  DROP TABLE "threads" CASCADE;
  DROP TABLE "posts_forum" CASCADE;
  DROP TABLE "post_revisions" CASCADE;
  DROP TABLE "reactions" CASCADE;
  DROP TABLE "thread_subscriptions" CASCADE;
  DROP TABLE "mentions" CASCADE;
  DROP TABLE "favorites" CASCADE;
  DROP TABLE "fan_uploads" CASCADE;
  DROP TABLE "fan_uploads_texts" CASCADE;
  DROP TABLE "contests" CASCADE;
  DROP TABLE "contests_locales" CASCADE;
  DROP TABLE "_contests_v" CASCADE;
  DROP TABLE "_contests_v_locales" CASCADE;
  DROP TABLE "contest_votes" CASCADE;
  DROP TABLE "fan_of_month" CASCADE;
  DROP TABLE "fan_of_month_locales" CASCADE;
  DROP TABLE "badges" CASCADE;
  DROP TABLE "badges_locales" CASCADE;
  DROP TABLE "user_badges" CASCADE;
  DROP TABLE "xp_events" CASCADE;
  DROP TABLE "reports" CASCADE;
  DROP TABLE "moderation_actions" CASCADE;
  DROP TABLE "appeals" CASCADE;
  DROP TABLE "word_filters" CASCADE;
  DROP TABLE "notification_prefs" CASCADE;
  DROP TABLE "notifications" CASCADE;
  DROP TABLE "notification_deliveries" CASCADE;
  DROP TABLE "telegram_links" CASCADE;
  DROP TABLE "announcements_channels" CASCADE;
  DROP TABLE "announcements" CASCADE;
  DROP TABLE "announcements_locales" CASCADE;
  DROP TABLE "_announcements_v_version_channels" CASCADE;
  DROP TABLE "_announcements_v" CASCADE;
  DROP TABLE "_announcements_v_locales" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "site_settings_social_links" CASCADE;
  DROP TABLE "site_settings_social_links_locales" CASCADE;
  DROP TABLE "site_settings_contact_emails" CASCADE;
  DROP TABLE "site_settings_contact_emails_locales" CASCADE;
  DROP TABLE "site_settings_media_kit_numbers" CASCADE;
  DROP TABLE "site_settings_media_kit_numbers_locales" CASCADE;
  DROP TABLE "site_settings_feature_overrides" CASCADE;
  ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_avatar_id_media_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_social_accounts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_private_media_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_albums_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_tracks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_videos_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gallery_albums_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gallery_items_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_events_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_event_attendance_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_ticket_codes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_posts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_post_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_news_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_faqs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_redirects_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_reels_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_courses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_course_waitlist_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_course_enrollments_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_plans_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_payments_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_promo_codes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gift_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_webhook_events_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_product_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_products_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_carts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_orders_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_stock_reservations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_ad_requests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_page_views_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_short_links_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_forum_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_threads_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_posts_forum_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_post_revisions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_reactions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_thread_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_mentions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_favorites_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_fan_uploads_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_contests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_contest_votes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_fan_of_month_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_badges_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_user_badges_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_xp_events_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_reports_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_moderation_actions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_appeals_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_word_filters_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_notification_prefs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_notifications_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_notification_deliveries_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_telegram_links_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_announcements_fk";
  
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_roles";
  CREATE TYPE "public"."enum_users_roles" AS ENUM('admin', 'artist', 'moderator');
  ALTER TABLE "users_roles" ALTER COLUMN "value" SET DATA TYPE "public"."enum_users_roles" USING "value"::"public"."enum_users_roles";
  ALTER TABLE "users" ALTER COLUMN "currency" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_currency";
  CREATE TYPE "public"."enum_users_currency" AS ENUM('RUB', 'UAH');
  ALTER TABLE "users" ALTER COLUMN "currency" SET DATA TYPE "public"."enum_users_currency" USING "currency"::"public"."enum_users_currency";
  DROP INDEX IF EXISTS "users_nickname_idx";
  DROP INDEX IF EXISTS "users_name_idx";
  DROP INDEX IF EXISTS "users_telegram_id_idx";
  DROP INDEX IF EXISTS "users_telegram_username_idx";
  DROP INDEX IF EXISTS "users_avatar_idx";
  DROP INDEX IF EXISTS "users_birth_year_idx";
  DROP INDEX IF EXISTS "users_timezone_idx";
  DROP INDEX IF EXISTS "users_xp_idx";
  DROP INDEX IF EXISTS "users_level_idx";
  DROP INDEX IF EXISTS "users_consent_pd_at_idx";
  DROP INDEX IF EXISTS "users_consent_rules_at_idx";
  DROP INDEX IF EXISTS "users_adult_confirmed_at_idx";
  DROP INDEX IF EXISTS "users_consent_pd_version_idx";
  DROP INDEX IF EXISTS "users_consent_rules_version_idx";
  DROP INDEX IF EXISTS "users_last_seen_at_idx";
  DROP INDEX IF EXISTS "users_banned_at_idx";
  DROP INDEX IF EXISTS "users_shadow_banned_at_idx";
  DROP INDEX IF EXISTS "users_muted_until_idx";
  DROP INDEX IF EXISTS "users_privacy_privacy_public_profile_idx";
  DROP INDEX IF EXISTS "users_privacy_privacy_show_badges_idx";
  DROP INDEX IF EXISTS "users_privacy_privacy_show_uploads_idx";
  DROP INDEX IF EXISTS "users_privacy_privacy_show_city_idx";
  DROP INDEX IF EXISTS "users_city_idx";
  DROP INDEX IF EXISTS "users_country_code_idx";
  DROP INDEX IF EXISTS "users_member_number_idx";
  DROP INDEX IF EXISTS "users_deleted_at_idx";
  DROP INDEX IF EXISTS "users_currency_idx";
  DROP INDEX IF EXISTS "media_blurhash_idx";
  DROP INDEX IF EXISTS "media_sizes_card_sizes_card_filename_idx";
  DROP INDEX IF EXISTS "media_sizes_hero_sizes_hero_filename_idx";
  DROP INDEX IF EXISTS "media_alt_idx";
  DROP INDEX IF EXISTS "pages_key_idx";
  DROP INDEX IF EXISTS "pages_published_at_idx";
  DROP INDEX IF EXISTS "pages_min_level_idx";
  DROP INDEX IF EXISTS "pages__status_idx";
  DROP INDEX IF EXISTS "pages_title_idx";
  DROP INDEX IF EXISTS "pages_seo_title_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_social_accounts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_private_media_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_albums_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_tracks_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_videos_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_gallery_albums_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_gallery_items_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_events_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_event_attendance_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_ticket_codes_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_posts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_post_categories_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_news_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_faqs_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_redirects_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_reels_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_courses_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_course_waitlist_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_course_enrollments_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_plans_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_subscriptions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_payments_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_promo_codes_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_gift_subscriptions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_webhook_events_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_product_categories_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_products_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_carts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_orders_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_stock_reservations_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_ad_requests_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_page_views_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_short_links_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_forum_categories_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_threads_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_posts_forum_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_post_revisions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_reactions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_thread_subscriptions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_mentions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_favorites_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_fan_uploads_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_contests_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_contest_votes_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_fan_of_month_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_badges_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_user_badges_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_xp_events_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_reports_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_moderation_actions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_appeals_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_word_filters_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_notification_prefs_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_notifications_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_notification_deliveries_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_telegram_links_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_announcements_id_idx";
  DROP INDEX IF EXISTS "site_settings_site_title_idx";
  ALTER TABLE "pages" ALTER COLUMN "status" DROP DEFAULT;
  ALTER TABLE "pages" ALTER COLUMN "status" SET DATA TYPE "public"."enum_pages_status" USING "status"::text::"public"."enum_pages_status";
  ALTER TABLE "pages" ALTER COLUMN "status" SET DEFAULT 'draft';
  ALTER TABLE "pages" ALTER COLUMN "status" SET NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "slug" SET NOT NULL;
  ALTER TABLE "pages_locales" ALTER COLUMN "body" SET NOT NULL;
  ALTER TABLE "users" DROP COLUMN "nickname";
  ALTER TABLE "users" DROP COLUMN "name";
  ALTER TABLE "users" DROP COLUMN "telegram_id";
  ALTER TABLE "users" DROP COLUMN "telegram_username";
  ALTER TABLE "users" DROP COLUMN "avatar_id";
  ALTER TABLE "users" DROP COLUMN "bio";
  ALTER TABLE "users" DROP COLUMN "birth_year";
  ALTER TABLE "users" DROP COLUMN "timezone";
  ALTER TABLE "users" DROP COLUMN "xp";
  ALTER TABLE "users" DROP COLUMN "level";
  ALTER TABLE "users" DROP COLUMN "consent_pd_at";
  ALTER TABLE "users" DROP COLUMN "consent_rules_at";
  ALTER TABLE "users" DROP COLUMN "adult_confirmed_at";
  ALTER TABLE "users" DROP COLUMN "consent_pd_version";
  ALTER TABLE "users" DROP COLUMN "consent_rules_version";
  ALTER TABLE "users" DROP COLUMN "last_seen_at";
  ALTER TABLE "users" DROP COLUMN "banned_at";
  ALTER TABLE "users" DROP COLUMN "banned_reason";
  ALTER TABLE "users" DROP COLUMN "shadow_banned_at";
  ALTER TABLE "users" DROP COLUMN "muted_until";
  ALTER TABLE "users" DROP COLUMN "privacy_public_profile";
  ALTER TABLE "users" DROP COLUMN "privacy_show_badges";
  ALTER TABLE "users" DROP COLUMN "privacy_show_uploads";
  ALTER TABLE "users" DROP COLUMN "privacy_show_city";
  ALTER TABLE "users" DROP COLUMN "city";
  ALTER TABLE "users" DROP COLUMN "country_code";
  ALTER TABLE "users" DROP COLUMN "member_number";
  DROP SEQUENCE "member_number_seq";
  ALTER TABLE "users" DROP COLUMN "deleted_at";
  ALTER TABLE "media" DROP COLUMN "blurhash";
  ALTER TABLE "media" DROP COLUMN "sizes_card_url";
  ALTER TABLE "media" DROP COLUMN "sizes_card_width";
  ALTER TABLE "media" DROP COLUMN "sizes_card_height";
  ALTER TABLE "media" DROP COLUMN "sizes_card_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_card_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_card_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_url";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_width";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_height";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_filename";
  ALTER TABLE "pages" DROP COLUMN "key";
  ALTER TABLE "pages" DROP COLUMN "published_at";
  ALTER TABLE "pages" DROP COLUMN "min_level";
  ALTER TABLE "pages" DROP COLUMN "_status";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "social_accounts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "private_media_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "albums_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tracks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "videos_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gallery_albums_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gallery_items_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "events_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "event_attendance_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ticket_codes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "posts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "news_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "faqs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "redirects_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reels_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "courses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_waitlist_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_enrollments_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "plans_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payments_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "promo_codes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gift_subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "webhook_events_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "product_categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "products_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "carts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "orders_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_reservations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ad_requests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "page_views_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "short_links_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "forum_categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "threads_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "posts_forum_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "post_revisions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reactions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "thread_subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "mentions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "favorites_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fan_uploads_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "contests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "contest_votes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fan_of_month_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "badges_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "user_badges_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "xp_events_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reports_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "moderation_actions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "appeals_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "word_filters_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notification_prefs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notifications_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notification_deliveries_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "telegram_links_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "announcements_id";
  ALTER TABLE "site_settings_locales" DROP COLUMN "site_title";
  ALTER TABLE "site_settings_locales" DROP COLUMN "site_description";
  DROP TYPE "public"."enum_social_accounts_provider";
  DROP TYPE "public"."enum_albums_links_platform";
  DROP TYPE "public"."enum_albums_type";
  DROP TYPE "public"."enum_albums_status";
  DROP TYPE "public"."enum__albums_v_version_links_platform";
  DROP TYPE "public"."enum__albums_v_version_type";
  DROP TYPE "public"."enum__albums_v_version_status";
  DROP TYPE "public"."enum__albums_v_published_locale";
  DROP TYPE "public"."enum_tracks_status";
  DROP TYPE "public"."enum__tracks_v_version_status";
  DROP TYPE "public"."enum__tracks_v_published_locale";
  DROP TYPE "public"."enum_videos_provider";
  DROP TYPE "public"."enum_videos_status";
  DROP TYPE "public"."enum__videos_v_version_provider";
  DROP TYPE "public"."enum__videos_v_version_status";
  DROP TYPE "public"."enum__videos_v_published_locale";
  DROP TYPE "public"."enum_gallery_albums_status";
  DROP TYPE "public"."enum__gallery_albums_v_version_status";
  DROP TYPE "public"."enum__gallery_albums_v_published_locale";
  DROP TYPE "public"."enum_gallery_items_status";
  DROP TYPE "public"."enum__gallery_items_v_version_status";
  DROP TYPE "public"."enum__gallery_items_v_published_locale";
  DROP TYPE "public"."events_business_status";
  DROP TYPE "public"."enum_events_status";
  DROP TYPE "public"."_events_v_version_business_status";
  DROP TYPE "public"."enum__events_v_version_status";
  DROP TYPE "public"."enum__events_v_published_locale";
  DROP TYPE "public"."enum_event_attendance_type";
  DROP TYPE "public"."enum_posts_status";
  DROP TYPE "public"."enum__posts_v_version_status";
  DROP TYPE "public"."enum__posts_v_published_locale";
  DROP TYPE "public"."enum_post_categories_status";
  DROP TYPE "public"."enum__post_categories_v_version_status";
  DROP TYPE "public"."enum__post_categories_v_published_locale";
  DROP TYPE "public"."enum_news_status";
  DROP TYPE "public"."enum__news_v_version_status";
  DROP TYPE "public"."enum__news_v_published_locale";
  DROP TYPE "public"."pages_business_status";
  DROP TYPE "public"."enum__pages_v_version_available_locales";
  DROP TYPE "public"."_pages_v_version_business_status";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum__pages_v_published_locale";
  DROP TYPE "public"."enum_faqs_status";
  DROP TYPE "public"."enum__faqs_v_version_status";
  DROP TYPE "public"."enum__faqs_v_published_locale";
  DROP TYPE "public"."enum_redirects_locale";
  DROP TYPE "public"."enum_reels_platform";
  DROP TYPE "public"."enum_reels_kind";
  DROP TYPE "public"."enum_reels_status";
  DROP TYPE "public"."enum__reels_v_version_platform";
  DROP TYPE "public"."enum__reels_v_version_kind";
  DROP TYPE "public"."enum__reels_v_version_status";
  DROP TYPE "public"."enum__reels_v_published_locale";
  DROP TYPE "public"."enum_courses_tariffs_prices_currency";
  DROP TYPE "public"."enum_courses_tariffs_installment_prices_currency";
  DROP TYPE "public"."enum_courses_tariffs_style";
  DROP TYPE "public"."enum_courses_tariffs_status";
  DROP TYPE "public"."enum_courses_annotations_anchor";
  DROP TYPE "public"."courses_business_status";
  DROP TYPE "public"."enum_courses_status";
  DROP TYPE "public"."enum__courses_v_version_tariffs_prices_currency";
  DROP TYPE "public"."enum__courses_v_version_tariffs_installment_prices_currency";
  DROP TYPE "public"."enum__courses_v_version_tariffs_style";
  DROP TYPE "public"."enum__courses_v_version_tariffs_status";
  DROP TYPE "public"."enum__courses_v_version_annotations_anchor";
  DROP TYPE "public"."_courses_v_version_business_status";
  DROP TYPE "public"."enum__courses_v_version_status";
  DROP TYPE "public"."enum__courses_v_published_locale";
  DROP TYPE "public"."enum_course_waitlist_locale";
  DROP TYPE "public"."enum_course_enrollments_source";
  DROP TYPE "public"."enum_plans_prices_currency";
  DROP TYPE "public"."enum_plans_prices_interval";
  DROP TYPE "public"."enum_subscriptions_status";
  DROP TYPE "public"."enum_subscriptions_provider";
  DROP TYPE "public"."enum_subscriptions_currency";
  DROP TYPE "public"."enum_payments_provider";
  DROP TYPE "public"."enum_payments_status";
  DROP TYPE "public"."enum_payments_currency";
  DROP TYPE "public"."enum_promo_codes_type";
  DROP TYPE "public"."enum_promo_codes_currency";
  DROP TYPE "public"."enum_webhook_events_provider";
  DROP TYPE "public"."enum_webhook_events_status";
  DROP TYPE "public"."enum_product_categories_status";
  DROP TYPE "public"."enum__product_categories_v_version_status";
  DROP TYPE "public"."enum__product_categories_v_published_locale";
  DROP TYPE "public"."enum_products_prices_currency";
  DROP TYPE "public"."enum_products_status";
  DROP TYPE "public"."enum__products_v_version_prices_currency";
  DROP TYPE "public"."enum__products_v_version_status";
  DROP TYPE "public"."enum__products_v_published_locale";
  DROP TYPE "public"."enum_carts_currency";
  DROP TYPE "public"."enum_orders_status";
  DROP TYPE "public"."enum_orders_currency";
  DROP TYPE "public"."enum_orders_shipping_method";
  DROP TYPE "public"."enum_ad_requests_status";
  DROP TYPE "public"."enum_page_views_locale";
  DROP TYPE "public"."enum_forum_categories_status";
  DROP TYPE "public"."enum__forum_categories_v_version_status";
  DROP TYPE "public"."enum__forum_categories_v_published_locale";
  DROP TYPE "public"."enum_threads_language";
  DROP TYPE "public"."enum_threads_linked_collection";
  DROP TYPE "public"."enum_posts_forum_status";
  DROP TYPE "public"."enum_reactions_target_collection";
  DROP TYPE "public"."enum_reactions_type";
  DROP TYPE "public"."enum_favorites_target_collection";
  DROP TYPE "public"."enum_fan_uploads_kind";
  DROP TYPE "public"."enum_fan_uploads_source";
  DROP TYPE "public"."enum_fan_uploads_language";
  DROP TYPE "public"."enum_fan_uploads_status";
  DROP TYPE "public"."contests_business_status";
  DROP TYPE "public"."enum_contests_status";
  DROP TYPE "public"."_contests_v_version_business_status";
  DROP TYPE "public"."enum__contests_v_version_status";
  DROP TYPE "public"."enum__contests_v_published_locale";
  DROP TYPE "public"."enum_badges_rarity";
  DROP TYPE "public"."enum_xp_events_type";
  DROP TYPE "public"."enum_xp_events_subject_collection";
  DROP TYPE "public"."enum_reports_target_collection";
  DROP TYPE "public"."enum_reports_reason";
  DROP TYPE "public"."enum_reports_status";
  DROP TYPE "public"."enum_reports_priority";
  DROP TYPE "public"."enum_moderation_actions_target_collection";
  DROP TYPE "public"."enum_moderation_actions_action";
  DROP TYPE "public"."enum_appeals_status";
  DROP TYPE "public"."enum_word_filters_locale";
  DROP TYPE "public"."enum_word_filters_kind";
  DROP TYPE "public"."enum_word_filters_severity";
  DROP TYPE "public"."enum_word_filters_category";
  DROP TYPE "public"."enum_notification_prefs_channel";
  DROP TYPE "public"."enum_notification_prefs_type";
  DROP TYPE "public"."enum_notifications_type";
  DROP TYPE "public"."enum_notification_deliveries_channel";
  DROP TYPE "public"."enum_notification_deliveries_status";
  DROP TYPE "public"."enum_announcements_channels";
  DROP TYPE "public"."enum_announcements_audience";
  DROP TYPE "public"."enum_announcements_status";
  DROP TYPE "public"."enum__announcements_v_version_channels";
  DROP TYPE "public"."enum__announcements_v_version_audience";
  DROP TYPE "public"."enum__announcements_v_version_status";
  DROP TYPE "public"."enum__announcements_v_published_locale";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_site_settings_feature_overrides_feature";`);
}
