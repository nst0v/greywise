import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { PayloadRequest } from 'payload';

export const counterColumns = {
  users: { xp: 'xp' },
  tracks: { playCount: 'play_count' },
  events: { goingCount: 'going_count' },
  reels: { views: 'views', likes: 'likes' },
  forumCategories: { threadsCount: 'threads_count', postsCount: 'posts_count' },
  threads: {
    repliesCount: 'replies_count',
    reactionsCount: 'reactions_count',
    viewsCount: 'views_count',
  },
  posts_forum: { reactionsCount: 'reactions_count' },
  fanQuestions: { likesCount: 'likes_count' },
  fanUploads: { likesCount: 'likes_count', viewsCount: 'views_count' },
  promoCodes: { usedCount: 'used_count' },
  pageViews: { count: 'count' },
  shortLinks: { clicks: 'clicks' },
} as const;
export type CounterCollection = keyof typeof counterColumns;
const tableNames: Record<CounterCollection, string> = {
  users: 'users',
  tracks: 'tracks',
  events: 'events',
  reels: 'reels',
  forumCategories: 'forum_categories',
  threads: 'threads',
  posts_forum: 'posts_forum',
  fanQuestions: 'fan_questions',
  fanUploads: 'fan_uploads',
  promoCodes: 'promo_codes',
  pageViews: 'page_views',
  shortLinks: 'short_links',
};

export async function readCounterSnapshot(
  req: PayloadRequest,
  collection: CounterCollection,
  id: number,
): Promise<Record<string, number>> {
  const transactionID = await req.transactionID;
  const session = transactionID ? req.payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new Error('Counter snapshots require the write transaction.');
  const columns = Object.entries(counterColumns[collection]);
  const select = sql.join(
    columns.map(([name, column]) => sql`${sql.identifier(column)} AS ${sql.identifier(name)}`),
    sql`, `,
  );
  const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  const result = await transaction.execute(
    sql`SELECT ${select} FROM ${sql.identifier(tableNames[collection])} WHERE id = ${id} FOR UPDATE`,
  );
  const row: unknown = result.rows[0];
  return z
    .record(z.string(), z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER))
    .parse(row);
}

export async function changeCounter<C extends CounterCollection>(
  req: PayloadRequest,
  collection: C,
  id: number,
  field: keyof (typeof counterColumns)[C],
  delta: number,
): Promise<void> {
  z.number().int().positive().parse(id);
  z.number().int().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER).parse(delta);
  const transactionID = await req.transactionID;
  const session = transactionID ? req.payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new Error('Counter writes require the triggering write transaction.');
  const columns = counterColumns[collection];
  const column: unknown = Reflect.get(columns, String(field));
  if (typeof column !== 'string') throw new Error('Unknown counter.');
  const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  const table = sql.identifier(tableNames[collection]);
  const name = sql.identifier(column);
  const result = await transaction.execute(
    sql`UPDATE ${table} SET ${name} = coalesce(${name},0) + ${delta}, updated_at = now() WHERE id = ${id} AND coalesce(${name},0) + ${delta} BETWEEN 0 AND 9007199254740991 RETURNING id`,
  );
  if (result.rows.length !== 1)
    throw new Error('Counter target is missing or the counter would exceed its bounds.');
}
