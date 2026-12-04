import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_stock_reservations_state" AS ENUM('active', 'consumed', 'released');
  CREATE TYPE "public"."enum_shop_interests_locale" AS ENUM('ru', 'uk');
  CREATE TYPE "public"."enum_shop_interests_kind" AS ENUM('drop', 'restock', 'showcase');
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'packed' BEFORE 'shipped';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'delivered' BEFORE 'canceled';
  ALTER TYPE "public"."enum_orders_shipping_method" ADD VALUE 'cdek';
  ALTER TYPE "public"."enum_orders_shipping_method" ADD VALUE 'russianPost';
  ALTER TYPE "public"."enum_orders_shipping_method" ADD VALUE 'novaPoshta';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'shop-maintenance' BEFORE 'account-anonymize';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'shop-order-message' BEFORE 'account-anonymize';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'shop-interest-message' BEFORE 'account-anonymize';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'shop-maintenance' BEFORE 'account-anonymize';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'shop-order-message' BEFORE 'account-anonymize';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'shop-interest-message' BEFORE 'account-anonymize';
  CREATE TABLE "products_variants_locales" (
  	"color" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_products_v_version_variants_locales" (
  	"color" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "orders_timeline" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"status" varchar NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "shop_interests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"sku" varchar,
  	"user_id" integer,
  	"email" varchar,
  	"telegram_id" varchar,
  	"key" varchar NOT NULL,
  	"locale" "enum_shop_interests_locale" NOT NULL,
  	"kind" "enum_shop_interests_kind" NOT NULL,
  	"notified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stock_adjustments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"sku" varchar NOT NULL,
  	"delta" numeric NOT NULL,
  	"reason" varchar NOT NULL,
  	"actor_id" integer NOT NULL,
  	"before_stock" numeric NOT NULL,
  	"after_stock" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "products_variants" ADD COLUMN "size" varchar;
  ALTER TABLE "products_variants" ADD COLUMN "max_per_order" numeric DEFAULT 5;
  ALTER TABLE "products" ADD COLUMN "max_per_person" numeric DEFAULT 5;
  ALTER TABLE "products_locales" ADD COLUMN "size_guide" varchar;
  ALTER TABLE "products_locales" ADD COLUMN "shipping_info" varchar;
  ALTER TABLE "_products_v_version_variants" ADD COLUMN "size" varchar;
  ALTER TABLE "_products_v_version_variants" ADD COLUMN "max_per_order" numeric DEFAULT 5;
  ALTER TABLE "_products_v" ADD COLUMN "version_max_per_person" numeric DEFAULT 5;
  ALTER TABLE "_products_v_locales" ADD COLUMN "version_size_guide" varchar;
  ALTER TABLE "_products_v_locales" ADD COLUMN "version_shipping_info" varchar;
  ALTER TABLE "carts_items" ADD COLUMN "unit_price" numeric;
  ALTER TABLE "orders" ADD COLUMN "cart_id" integer;
  ALTER TABLE "orders" ADD COLUMN "locale" "enum_orders_locale" DEFAULT 'ru';
  ALTER TABLE "orders" ADD COLUMN "contact" jsonb;
  ALTER TABLE "orders" ADD COLUMN "promo_id" integer;
  ALTER TABLE "orders" ADD COLUMN "reservation_expires_at" timestamp(3) with time zone;
  ALTER TABLE "orders" ADD COLUMN "tracking_number" varchar;
  ALTER TABLE "orders" ADD COLUMN "stock_settled" boolean DEFAULT false;
  ALTER TABLE "stock_reservations" ADD COLUMN "order_id" integer;
  ALTER TABLE "stock_reservations" ADD COLUMN "state" "enum_stock_reservations_state" DEFAULT 'active';
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shop_interests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_adjustments_id" integer;
  ALTER TABLE "products_variants_locales" ADD CONSTRAINT "products_variants_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_variants_locales" ADD CONSTRAINT "_products_v_version_variants_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_timeline" ADD CONSTRAINT "orders_timeline_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shop_interests" ADD CONSTRAINT "shop_interests_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shop_interests" ADD CONSTRAINT "shop_interests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "products_variants_color_idx" ON "products_variants_locales" USING btree ("color","_locale");
  CREATE UNIQUE INDEX "products_variants_locales_locale_parent_id_unique" ON "products_variants_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "products_variants_locales_parent_id_idx" ON "products_variants_locales" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_variants_color_idx" ON "_products_v_version_variants_locales" USING btree ("color","_locale");
  CREATE UNIQUE INDEX "_products_v_version_variants_locales_locale_parent_id_unique" ON "_products_v_version_variants_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_products_v_version_variants_locales_parent_id_idx" ON "_products_v_version_variants_locales" USING btree ("_parent_id");
  CREATE INDEX "orders_timeline_order_idx" ON "orders_timeline" USING btree ("_order");
  CREATE INDEX "orders_timeline_parent_id_idx" ON "orders_timeline" USING btree ("_parent_id");
  CREATE INDEX "orders_timeline_status_idx" ON "orders_timeline" USING btree ("status");
  CREATE INDEX "orders_timeline_at_idx" ON "orders_timeline" USING btree ("at");
  CREATE INDEX "shop_interests_product_idx" ON "shop_interests" USING btree ("product_id");
  CREATE INDEX "shop_interests_sku_idx" ON "shop_interests" USING btree ("sku");
  CREATE INDEX "shop_interests_user_idx" ON "shop_interests" USING btree ("user_id");
  CREATE INDEX "shop_interests_email_idx" ON "shop_interests" USING btree ("email");
  CREATE INDEX "shop_interests_telegram_id_idx" ON "shop_interests" USING btree ("telegram_id");
  CREATE UNIQUE INDEX "shop_interests_key_idx" ON "shop_interests" USING btree ("key");
  CREATE INDEX "shop_interests_locale_idx" ON "shop_interests" USING btree ("locale");
  CREATE INDEX "shop_interests_kind_idx" ON "shop_interests" USING btree ("kind");
  CREATE INDEX "shop_interests_notified_at_idx" ON "shop_interests" USING btree ("notified_at");
  CREATE INDEX "shop_interests_updated_at_idx" ON "shop_interests" USING btree ("updated_at");
  CREATE INDEX "shop_interests_created_at_idx" ON "shop_interests" USING btree ("created_at");
  CREATE INDEX "product_kind_notifiedAt_idx" ON "shop_interests" USING btree ("product_id","kind","notified_at");
  CREATE INDEX "stock_adjustments_product_idx" ON "stock_adjustments" USING btree ("product_id");
  CREATE INDEX "stock_adjustments_sku_idx" ON "stock_adjustments" USING btree ("sku");
  CREATE INDEX "stock_adjustments_delta_idx" ON "stock_adjustments" USING btree ("delta");
  CREATE INDEX "stock_adjustments_actor_idx" ON "stock_adjustments" USING btree ("actor_id");
  CREATE INDEX "stock_adjustments_before_stock_idx" ON "stock_adjustments" USING btree ("before_stock");
  CREATE INDEX "stock_adjustments_after_stock_idx" ON "stock_adjustments" USING btree ("after_stock");
  CREATE INDEX "stock_adjustments_updated_at_idx" ON "stock_adjustments" USING btree ("updated_at");
  CREATE INDEX "stock_adjustments_created_at_idx" ON "stock_adjustments" USING btree ("created_at");
  ALTER TABLE "orders" ADD CONSTRAINT "orders_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_promo_id_promo_codes_id_fk" FOREIGN KEY ("promo_id") REFERENCES "public"."promo_codes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shop_interests_fk" FOREIGN KEY ("shop_interests_id") REFERENCES "public"."shop_interests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_adjustments_fk" FOREIGN KEY ("stock_adjustments_id") REFERENCES "public"."stock_adjustments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_variants_size_idx" ON "products_variants" USING btree ("size");
  CREATE INDEX "products_variants_max_per_order_idx" ON "products_variants" USING btree ("max_per_order");
  CREATE INDEX "products_max_per_person_idx" ON "products" USING btree ("max_per_person");
  CREATE INDEX "_products_v_version_variants_size_idx" ON "_products_v_version_variants" USING btree ("size");
  CREATE INDEX "_products_v_version_variants_max_per_order_idx" ON "_products_v_version_variants" USING btree ("max_per_order");
  CREATE INDEX "_products_v_version_version_max_per_person_idx" ON "_products_v" USING btree ("version_max_per_person");
  CREATE INDEX "carts_items_unit_price_idx" ON "carts_items" USING btree ("unit_price");
  CREATE INDEX "orders_cart_idx" ON "orders" USING btree ("cart_id");
  CREATE INDEX "orders_locale_idx" ON "orders" USING btree ("locale");
  CREATE INDEX "orders_promo_idx" ON "orders" USING btree ("promo_id");
  CREATE INDEX "orders_reservation_expires_at_idx" ON "orders" USING btree ("reservation_expires_at");
  CREATE INDEX "orders_tracking_number_idx" ON "orders" USING btree ("tracking_number");
  CREATE INDEX "orders_stock_settled_idx" ON "orders" USING btree ("stock_settled");
  CREATE INDEX "stock_reservations_order_idx" ON "stock_reservations" USING btree ("order_id");
  CREATE INDEX "stock_reservations_state_idx" ON "stock_reservations" USING btree ("state");
  CREATE INDEX "payload_locked_documents_rels_shop_interests_id_idx" ON "payload_locked_documents_rels" USING btree ("shop_interests_id");
  CREATE INDEX "payload_locked_documents_rels_stock_adjustments_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_adjustments_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_variants_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_variants_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_timeline" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shop_interests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_adjustments" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "products_variants_locales" CASCADE;
  DROP TABLE "_products_v_version_variants_locales" CASCADE;
  DROP TABLE "orders_timeline" CASCADE;
  DROP TABLE "shop_interests" CASCADE;
  DROP TABLE "stock_adjustments" CASCADE;
  ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_cart_id_carts_id_fk";
  
  ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_promo_id_promo_codes_id_fk";
  
  ALTER TABLE "stock_reservations" DROP CONSTRAINT IF EXISTS "stock_reservations_order_id_orders_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_shop_interests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_stock_adjustments_fk";
  
  ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_orders_status";
  CREATE TYPE "public"."enum_orders_status" AS ENUM('pending', 'paid', 'packing', 'shipped', 'completed', 'canceled', 'refunded');
  UPDATE orders SET status=CASE status WHEN 'packed' THEN 'packing' WHEN 'delivered' THEN 'completed' ELSE status END;
  ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::"public"."enum_orders_status";
  ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE "public"."enum_orders_status" USING "status"::"public"."enum_orders_status";
  ALTER TABLE "orders" ALTER COLUMN "shipping_method" SET DATA TYPE text;
  DROP TYPE "public"."enum_orders_shipping_method";
  CREATE TYPE "public"."enum_orders_shipping_method" AS ENUM('pickup', 'post', 'courier');
  UPDATE orders SET shipping_method=CASE shipping_method WHEN 'russianPost' THEN 'post' WHEN 'novaPoshta' THEN 'post' WHEN 'cdek' THEN 'courier' ELSE shipping_method END;
  ALTER TABLE "orders" ALTER COLUMN "shipping_method" SET DATA TYPE "public"."enum_orders_shipping_method" USING "shipping_method"::"public"."enum_orders_shipping_method";
  DELETE FROM payload_jobs WHERE task_slug::text IN ('shop-maintenance', 'shop-order-message', 'shop-interest-message');
  DELETE FROM payload_jobs_log WHERE task_slug::text IN ('shop-maintenance', 'shop-order-message', 'shop-interest-message');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'privacy-retention', 'moderation-heavy', 'safety-appeal-link', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'expireSubscriptions', 'payment-webhook', 'payments-maintenance', 'payment-renewal', 'payment-refund', 'payment-message', 'account-anonymize', 'account-export', 'account-export-cleanup', 'privacy-retention', 'moderation-heavy', 'safety-appeal-link', 'forum-hot-scores', 'forum-notification', 'fan-upload-process', 'fan-upload-cleanup', 'fan-upload-notify', 'fan-month-award', 'fan-contest-notification', 'badge-source', 'badge-event', 'badge-listen', 'badge-refresh', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "products_variants_size_idx";
  DROP INDEX "products_variants_max_per_order_idx";
  DROP INDEX "products_max_per_person_idx";
  DROP INDEX "_products_v_version_variants_size_idx";
  DROP INDEX "_products_v_version_variants_max_per_order_idx";
  DROP INDEX "_products_v_version_version_max_per_person_idx";
  DROP INDEX "carts_items_unit_price_idx";
  DROP INDEX "orders_cart_idx";
  DROP INDEX "orders_locale_idx";
  DROP INDEX "orders_promo_idx";
  DROP INDEX "orders_reservation_expires_at_idx";
  DROP INDEX "orders_tracking_number_idx";
  DROP INDEX "orders_stock_settled_idx";
  DROP INDEX "stock_reservations_order_idx";
  DROP INDEX "stock_reservations_state_idx";
  DROP INDEX "payload_locked_documents_rels_shop_interests_id_idx";
  DROP INDEX "payload_locked_documents_rels_stock_adjustments_id_idx";
  ALTER TABLE "products_variants" DROP COLUMN "size";
  ALTER TABLE "products_variants" DROP COLUMN "max_per_order";
  ALTER TABLE "products" DROP COLUMN "max_per_person";
  ALTER TABLE "products_locales" DROP COLUMN "size_guide";
  ALTER TABLE "products_locales" DROP COLUMN "shipping_info";
  ALTER TABLE "_products_v_version_variants" DROP COLUMN "size";
  ALTER TABLE "_products_v_version_variants" DROP COLUMN "max_per_order";
  ALTER TABLE "_products_v" DROP COLUMN "version_max_per_person";
  ALTER TABLE "_products_v_locales" DROP COLUMN "version_size_guide";
  ALTER TABLE "_products_v_locales" DROP COLUMN "version_shipping_info";
  ALTER TABLE "carts_items" DROP COLUMN "unit_price";
  ALTER TABLE "orders" DROP COLUMN "cart_id";
  ALTER TABLE "orders" DROP COLUMN "locale";
  ALTER TABLE "orders" DROP COLUMN "contact";
  ALTER TABLE "orders" DROP COLUMN "promo_id";
  ALTER TABLE "orders" DROP COLUMN "reservation_expires_at";
  ALTER TABLE "orders" DROP COLUMN "tracking_number";
  ALTER TABLE "orders" DROP COLUMN "stock_settled";
  ALTER TABLE "stock_reservations" DROP COLUMN "order_id";
  ALTER TABLE "stock_reservations" DROP COLUMN "state";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "shop_interests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_adjustments_id";
  DROP TYPE "public"."enum_orders_locale";
  DROP TYPE "public"."enum_stock_reservations_state";
  DROP TYPE "public"."enum_shop_interests_locale";
  DROP TYPE "public"."enum_shop_interests_kind";`);
}
