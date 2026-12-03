import { sql } from '@payloadcms/db-postgres';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export function hotScore(values: {
  reactions: number;
  replies: number;
  uniqueRepliers: number;
  views: number;
  ageHours: number;
}): number {
  return (
    (values.reactions * 2 + values.replies * 3 + values.uniqueRepliers * 2 + values.views * 0.05) /
    Math.pow(Math.max(0, values.ageHours) + 2, 1.5)
  );
}

export async function recomputeHotScores(
  payload: Payload,
  now = new Date(),
  req?: PayloadRequest,
  threadId?: number,
) {
  const transactionID = await req?.transactionID;
  const session = transactionID ? payload.db.sessions?.[String(transactionID)] : undefined;
  const db = (session?.db ?? payload.db.drizzle) as Pick<PostgresAdapter['drizzle'], 'execute'>;
  const result = await db.execute(sql`
    WITH scores AS (
      SELECT t.id, (coalesce(t.reactions_count,0) * 2 +
        coalesce((SELECT sum(p.reactions_count) FROM posts_forum p WHERE p.thread_id=t.id AND p.status='visible' AND p.deleted_at IS NULL),0) * 2 +
        coalesce(t.replies_count,0) * 3 +
        (SELECT count(DISTINCT p.author_id) FROM posts_forum p WHERE p.thread_id=t.id AND p.status='visible' AND p.deleted_at IS NULL) * 2 +
        coalesce(t.views_count,0) * 0.05) /
        power(greatest(0,extract(epoch FROM (${now.toISOString()}::timestamptz - t.created_at)) / 3600) + 2,1.5) AS score
      FROM threads t WHERE t.deleted_at IS NULL AND
      ${threadId === undefined ? sql`greatest(coalesce(t.last_post_at,t.created_at),t.updated_at) >= ${new Date(now.getTime() - 7 * 86400000).toISOString()}::timestamptz` : sql`t.id=${threadId}`}
    ) UPDATE threads SET hot_score=scores.score FROM scores
      WHERE threads.id=scores.id AND threads.hot_score IS DISTINCT FROM scores.score RETURNING threads.id
  `);
  return result.rows.length;
}
