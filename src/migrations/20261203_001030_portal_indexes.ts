import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    CREATE EXTENSION IF NOT EXISTS unaccent;
    CREATE FUNCTION portal_lexical_text(document jsonb) RETURNS text
      LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $fn$
        SELECT coalesce(string_agg(value #>> '{}', ' '), '')
        FROM jsonb_path_query(document, '$.**.text') AS value
      $fn$;
    CREATE FUNCTION portal_unaccent(value text) RETURNS text
      LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $fn$
        SELECT public.unaccent('public.unaccent'::regdictionary, value)
      $fn$;
    CREATE INDEX threads_search_ru ON threads USING gin
      (to_tsvector('russian', coalesce(title, '') || ' ' || portal_lexical_text(body)))
      WHERE language = 'ru' AND deleted_at IS NULL;
    CREATE INDEX threads_search_uk ON threads USING gin
      (to_tsvector('simple', coalesce(title, '') || ' ' || portal_lexical_text(body)))
      WHERE language = 'uk' AND deleted_at IS NULL;
    CREATE INDEX threads_search_trgm_uk ON threads USING gin
      (portal_unaccent(lower(coalesce(title, '') || ' ' || portal_lexical_text(body))) gin_trgm_ops)
      WHERE language = 'uk' AND deleted_at IS NULL;
    CREATE INDEX forum_posts_search_ru ON posts_forum USING gin
      (to_tsvector('russian', portal_lexical_text(body))) WHERE status = 'visible' AND deleted_at IS NULL;
    CREATE INDEX forum_posts_search_uk ON posts_forum USING gin
      (to_tsvector('simple', portal_lexical_text(body))) WHERE status = 'visible' AND deleted_at IS NULL;
    CREATE INDEX forum_posts_search_trgm ON posts_forum USING gin
      (portal_unaccent(lower(portal_lexical_text(body))) gin_trgm_ops) WHERE status = 'visible' AND deleted_at IS NULL;
    CREATE INDEX threads_category_pinned_recent ON threads(category_id, is_pinned DESC, last_post_at DESC)
      WHERE deleted_at IS NULL;
    CREATE INDEX threads_hot_score_desc ON threads(hot_score DESC) WHERE deleted_at IS NULL;
    DROP INDEX "user_type_subjectCollection_subjectId_idx";
    CREATE UNIQUE INDEX "user_type_subjectCollection_subjectId_idx" ON xp_events
      (user_id,type,subject_collection,subject_id) NULLS NOT DISTINCT;
    DO $block$
    DECLARE table_name text;
    BEGIN
      FOREACH table_name IN ARRAY ARRAY['reports','fan_uploads','posts_forum','payments','subscriptions','webhook_events','appeals','notification_deliveries'] LOOP
        EXECUTE format('CREATE INDEX %I ON %I(created_at) WHERE status = %L', table_name || '_pending_queue', table_name, 'pending');
      END LOOP;
    END $block$;
    DO $block$
    DECLARE entry record;
    BEGIN
      FOR entry IN SELECT c.table_name, c.column_name FROM information_schema.columns c
        WHERE c.table_schema = 'public' AND c.data_type = 'numeric'
          AND c.column_name NOT IN ('lat','lng','x','y','hot_score') LOOP
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (%I = trunc(%I) AND %I BETWEEN -9007199254740991 AND 9007199254740991)',
          entry.table_name, left(entry.table_name || '_' || entry.column_name, 48) || '_safe_integer', entry.column_name, entry.column_name, entry.column_name);
      END LOOP;
    END $block$;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DO $block$
    DECLARE entry record;
    BEGIN
      FOR entry IN SELECT conrelid::regclass AS table_name, conname FROM pg_constraint
        WHERE connamespace = 'public'::regnamespace AND conname LIKE '%_safe_integer' LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', entry.table_name, entry.conname);
      END LOOP;
    END $block$;
    DROP INDEX IF EXISTS threads_search_ru, threads_search_uk, threads_search_trgm_uk,
      forum_posts_search_ru, forum_posts_search_uk, forum_posts_search_trgm,
      threads_category_pinned_recent, threads_hot_score_desc,
      reports_pending_queue, fan_uploads_pending_queue, posts_forum_pending_queue,
      payments_pending_queue, subscriptions_pending_queue, webhook_events_pending_queue,
      appeals_pending_queue, notification_deliveries_pending_queue;
    DROP FUNCTION portal_unaccent(text);
    DROP FUNCTION portal_lexical_text(jsonb);
    DROP INDEX "user_type_subjectCollection_subjectId_idx";
    CREATE UNIQUE INDEX "user_type_subjectCollection_subjectId_idx" ON xp_events
      (user_id,type,subject_collection,subject_id);
  `);
}
