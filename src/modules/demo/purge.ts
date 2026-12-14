import 'server-only';

import { DeleteObjectsCommand } from '@aws-sdk/client-s3';
import pg from 'pg';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';

import type { Payload } from 'payload';

const foreignKeys = z.array(
  z.object({
    source: z.string(),
    target: z.string(),
    column: z.string(),
    target_column: z.string(),
    nullable: z.boolean(),
  }),
);
const tablesSchema = z.array(z.object({ table_name: z.string() }));
const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;

export async function refreshForumTotals(client: pg.Client) {
  await client.query(`UPDATE forum_categories c SET
    threads_count=(SELECT count(*) FROM threads t WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL),
    posts_count=(SELECT count(*) FROM posts_forum p JOIN threads t ON t.id=p.thread_id WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL AND p.status='visible' AND p.deleted_at IS NULL),
    last_post_at=(SELECT max(t.last_post_at) FROM threads t WHERE t.category_id=c.id AND t.status='visible' AND t.deleted_at IS NULL)
    WHERE c.id IN (SELECT DISTINCT category_id FROM threads WHERE demo=true)
       OR c.id IN (SELECT id FROM demo_touched_categories)`);
}

// Check Lexical relationships, which are JSON rather than database foreign keys.
export function jsonReferencesDemo(value: unknown, ids: Map<string, Set<number>>): boolean {
  if (Array.isArray(value)) return value.some((entry) => jsonReferencesDemo(entry, ids));
  if (!value || typeof value !== 'object') return false;
  const node = value as Record<string, unknown>;
  const has = (collection: string, id: unknown) => {
    const numeric = id && typeof id === 'object' ? Reflect.get(id, 'id') : id;
    const numericId =
      typeof numeric === 'string' && /^[1-9]\d*$/u.test(numeric) ? Number(numeric) : numeric;
    return typeof numericId === 'number' && ids.get(collection)?.has(numericId) === true;
  };
  if (typeof node.collection === 'string' && has(node.collection, node.recordId)) return true;
  if (typeof node.relationTo === 'string' && has(node.relationTo, node.value)) return true;
  const block = typeof node.blockType === 'string' ? node.blockType : '';
  if (['courseCTA', 'episodeCarousel', 'plans'].includes(block) && has('courses', node.course))
    return true;
  if (block === 'image' && has('media', node.image)) return true;
  if (block === 'videoEmbed' && has('videos', node.video)) return true;
  if (
    ['gallery', 'filmStrip'].includes(block) &&
    Array.isArray(node.images) &&
    node.images.some((id) => has('media', id))
  )
    return true;
  if (block === 'plans' && Array.isArray(node.plans) && node.plans.some((id) => has('plans', id)))
    return true;
  if (
    block === 'reelsField' &&
    Array.isArray(node.reels) &&
    node.reels.some((id) => has('reels', id))
  )
    return true;
  if (block === 'chatFAQ' && Array.isArray(node.items) && node.items.some((id) => has('faqs', id)))
    return true;
  return Object.values(node).some((entry) => jsonReferencesDemo(entry, ids));
}

export async function purgeDemo(payload: Payload) {
  const client = new pg.Client({ connectionString: env.DATABASE_URI });
  await client.connect();
  try {
    await client.query('BEGIN');
    const roots = tablesSchema.parse(
      (
        await client.query(
          `SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='demo' ORDER BY table_name`,
        )
      ).rows,
    );
    // Prevent new incoming links between the reference audit and deletion.
    const allTables = tablesSchema.parse(
      (
        await client.query(
          `SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`,
        )
      ).rows,
    );
    await client.query(
      `LOCK TABLE ${allTables.map(({ table_name }) => quote(table_name)).join(', ')} IN SHARE ROW EXCLUSIVE MODE`,
    );
    await client.query(
      'CREATE TEMP TABLE demo_purge_rows (table_name text, row_id text, PRIMARY KEY(table_name,row_id)) ON COMMIT DROP',
    );
    await client.query(
      'CREATE TEMP TABLE demo_touched_categories ON COMMIT DROP AS SELECT DISTINCT category_id AS id FROM threads WHERE demo=true',
    );
    const ids = new Map<string, Set<number>>();
    for (const { table_name: table } of roots) {
      await client.query(
        `INSERT INTO demo_purge_rows SELECT $1,id::text FROM ${quote(table)} WHERE demo=true`,
        [table],
      );
      const slug = Object.keys(payload.collections).find(
        (key) =>
          (payload.db.tableNameMap.get(key) ??
            key.replace(/[A-Z]/gu, (letter) => `_${letter.toLowerCase()}`)) === table,
      );
      if (slug) {
        const result = await client.query<{ id: number }>(
          `SELECT id FROM ${quote(table)} WHERE demo=true`,
        );
        ids.set(slug, new Set(result.rows.map((row) => row.id)));
      }
    }
    const keys = foreignKeys.parse(
      (
        await client.query(`SELECT s.relname AS source,t.relname AS target,a.attname AS column,b.attname AS target_column, NOT a.attnotnull AS nullable
      FROM pg_constraint c JOIN pg_class s ON s.oid=c.conrelid JOIN pg_namespace n ON n.oid=s.relnamespace
      JOIN pg_class t ON t.oid=c.confrelid JOIN pg_attribute a ON a.attrelid=s.oid AND a.attnum=c.conkey[1]
      JOIN pg_attribute b ON b.attrelid=t.oid AND b.attnum=c.confkey[1]
      WHERE c.contype='f' AND n.nspname='public' AND cardinality(c.conkey)=1`)
      ).rows,
    );
    const rootTables = new Set(roots.map((table) => table.table_name));
    let added: number;
    do {
      added = 0;
      for (const key of keys.filter(
        (entry) =>
          !rootTables.has(entry.source) && ['parent_id', '_parent_id'].includes(entry.column),
      )) {
        const result = await client.query(
          `INSERT INTO demo_purge_rows SELECT $1,s.id::text FROM ${quote(key.source)} s JOIN demo_purge_rows d ON d.table_name=$2 AND d.row_id=s.${quote(key.column)}::text ON CONFLICT DO NOTHING`,
          [key.source, key.target],
        );
        added += result.rowCount ?? 0;
      }
    } while (added > 0);
    for (const key of keys) {
      // The pin's sole key is its owning user. ON DELETE CASCADE removes only demo owners' pins.
      if (key.source === 'fan_map_pins' && key.column === 'user_id' && key.target === 'users')
        continue;
      const result = await client.query(
        `SELECT s.id FROM ${quote(key.source)} s JOIN ${quote(key.target)} t ON s.${quote(key.column)}=t.${quote(key.target_column)} JOIN demo_purge_rows d ON d.table_name=$1 AND d.row_id=t.id::text WHERE NOT EXISTS (SELECT 1 FROM demo_purge_rows own WHERE own.table_name=$2 AND own.row_id=s.id::text) LIMIT 1`,
        [key.target, key.source],
      );
      if (result.rowCount)
        throw new Error(
          `Purge refused: non-demo ${key.source} references demo ${key.target}. Replace that reference first.`,
        );
    }
    for (const [collection, values] of ids) {
      if (!values.size) continue;
      for (const [table, column, discriminator] of [
        ['threads', 'linked_id', 'linked_collection'],
        ['reports', 'target_id', 'target_collection'],
        ['reactions', 'target_id', 'target_collection'],
        ['xp_events', 'subject_id', 'subject_collection'],
        ['badge_events', 'subject_id', 'subject_collection'],
        ['favorites', 'target_id', 'target_collection'],
      ] as const) {
        const result = await client.query(
          `SELECT id FROM ${quote(table)} WHERE demo IS NOT TRUE AND ${quote(discriminator)}::text=$1 AND ${quote(column)}::text=ANY($2::text[]) LIMIT 1`,
          [collection, [...values].map(String)],
        );
        if (result.rowCount)
          throw new Error(`Purge refused: non-demo ${table} references demo ${collection}.`);
      }
    }
    const jsonColumns = z
      .array(z.object({ table_name: z.string(), column_name: z.string() }))
      .parse(
        (
          await client.query(
            `SELECT table_name,column_name FROM information_schema.columns c WHERE table_schema='public' AND data_type IN ('json','jsonb') AND EXISTS (SELECT 1 FROM information_schema.columns i WHERE i.table_schema=c.table_schema AND i.table_name=c.table_name AND i.column_name='id')`,
          )
        ).rows,
      );
    for (const { table_name: table, column_name: column } of jsonColumns) {
      const rows = await client.query<{ value: unknown }>(
        `SELECT ${quote(column)} AS value FROM ${quote(table)} s WHERE ${quote(column)} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM demo_purge_rows d WHERE d.table_name=$1 AND d.row_id=s.id::text)`,
        [table],
      );
      if (rows.rows.some((row) => jsonReferencesDemo(row.value, ids)))
        throw new Error(`Purge refused: non-demo ${table}.${column} embeds demo content.`);
    }
    const analyticsLink = await client.query(
      `SELECT id FROM analytics_days WHERE demo IS NOT TRUE AND visitor_hash IN (SELECT visitor_hash FROM analytics_visitors WHERE demo=true) LIMIT 1`,
    );
    if (analyticsLink.rowCount)
      throw new Error('Purge refused: real analytics reference a demo visitor.');
    const owned = tablesSchema.parse(
      (await client.query('SELECT DISTINCT table_name FROM demo_purge_rows')).rows,
    );
    const pending = new Set(owned.map((entry) => entry.table_name));
    const deletionOrder: string[] = [];
    while (pending.size) {
      const ready = [...pending].filter(
        (table) =>
          !keys.some((key) => !key.nullable && key.target === table && pending.has(key.source)),
      );
      if (!ready.length)
        throw new Error('Purge refused: required relationship cycle needs explicit handling.');
      for (const table of ready) {
        deletionOrder.push(table);
        pending.delete(table);
      }
    }
    const objects: { Bucket: string; Key: string }[] = [];
    for (const [table, Bucket] of [
      ['media', env.S3_BUCKET_MEDIA],
      ['private_media', env.S3_BUCKET_PRIVATE],
    ] as const) {
      const rows = await client.query<Record<string, unknown>>(
        `SELECT * FROM ${quote(table)} WHERE demo=true`,
      );
      for (const row of rows.rows)
        for (const [column, name] of Object.entries(row)) {
          if (
            (column === 'filename' || /^sizes_.*_filename$/u.test(column)) &&
            typeof name === 'string'
          ) {
            if (!name.startsWith('demo-') || name.includes('/'))
              throw new Error(
                'Purge refused: demo media filename is outside the reserved namespace.',
              );
            objects.push({ Bucket, Key: name });
          }
        }
    }
    const uploads = await client.query<{
      original_key: string | null;
      processed_key: string | null;
      poster_key: string | null;
      variants: Record<string, string> | null;
    }>('SELECT original_key,processed_key,poster_key,variants FROM fan_uploads WHERE demo=true');
    for (const row of uploads.rows)
      for (const Key of new Set([
        row.original_key,
        row.processed_key,
        row.poster_key,
        ...Object.values(row.variants ?? {}),
      ])) {
        if (!Key) continue;
        if (!/^fans\/processed\/demo-[a-zA-Z0-9-]+\//u.test(Key))
          throw new Error('Purge refused: fan media key outside the demo namespace.');
        const real = await client.query(
          `SELECT id FROM fan_uploads WHERE demo IS NOT TRUE AND (original_key=$1 OR processed_key=$1 OR poster_key=$1 OR variants::text LIKE $2) LIMIT 1`,
          [Key, `%${Key}%`],
        );
        if (real.rowCount) throw new Error('Purge refused: real fan upload shares a demo file.');
        objects.push({ Bucket: env.S3_BUCKET_PRIVATE, Key });
      }
    // S3 deletes are idempotent. If storage interrupts cleanup, the rolled-back demo rows allow retry.
    for (const Bucket of new Set(objects.map((object) => object.Bucket))) {
      const names = [
        ...new Set(
          objects.filter((object) => object.Bucket === Bucket).map((object) => object.Key),
        ),
      ];
      for (let offset = 0; offset < names.length; offset += 500) {
        const result = await getStorage().send(
          new DeleteObjectsCommand({
            Bucket,
            Delete: { Objects: names.slice(offset, offset + 500).map((Key) => ({ Key })) },
          }),
        );
        if (result.Errors?.length)
          throw new Error('Demo storage cleanup failed; rerun demo:purge.');
      }
    }
    for (const key of keys.filter(
      (entry) => entry.nullable && deletionOrder.includes(entry.source),
    ))
      await client.query(
        `UPDATE ${quote(key.source)} s SET ${quote(key.column)}=NULL WHERE EXISTS (SELECT 1 FROM demo_purge_rows d WHERE d.table_name=$1 AND d.row_id=s.id::text)`,
        [key.source],
      );
    for (const table of deletionOrder)
      await client.query(
        `DELETE FROM ${quote(table)} s USING demo_purge_rows d WHERE d.table_name=$1 AND d.row_id=s.id::text`,
        [table],
      );
    await refreshForumTotals(client);
    await client.query('COMMIT');
    return { files: objects.length };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}
