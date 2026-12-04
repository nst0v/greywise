import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { processBadgeEvent } from './engine';

import type { BadgeDb } from './store';
import type { Payload } from 'payload';

export function previousUtcWeek(now: Date) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
  return { start: new Date(end.getTime() - 7 * 86400000).toISOString(), end: end.toISOString() };
}

export async function awardWeeklyCommenter(payload: Payload, now = new Date()) {
  const week = previousUtcWeek(now);
  const key = `weekly-top-commenter:${week.start.slice(0, 10)}`;
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Weekly rewards require a transaction.');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Weekly reward transaction unavailable.');
    const db = session.db as BadgeDb;
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`);
    const previous = await db.execute(
      sql`SELECT user_id AS id FROM badge_events WHERE key=${key} LIMIT 1`,
    );
    if (previous.rows.length) {
      await payload.db.commitTransaction(transactionID);
      return z.object({ id: z.coerce.number().int().positive() }).parse(previous.rows[0]).id;
    }
    const result = await db.execute(sql`SELECT p.author_id AS id,count(*)::int AS replies,
      array_agg(p.id ORDER BY p.id) AS "postIds",array_agg(DISTINCT p.thread_id) AS "threadIds"
      FROM posts_forum p JOIN threads t ON t.id=p.thread_id JOIN users u ON u.id=p.author_id
      JOIN forum_categories c ON c.id=t.category_id AND c.deleted_at IS NULL
      WHERE p.created_at>=${week.start} AND p.created_at<${week.end}
        AND p.status='visible' AND p.deleted_at IS NULL AND t.status='visible' AND t.deleted_at IS NULL AND coalesce(t.linked_published,true)=true
        AND c._status='published' AND u.deleted_at IS NULL AND u.banned_at IS NULL AND u.anonymized_at IS NULL
      GROUP BY p.author_id,u.member_number ORDER BY replies DESC,u.member_number ASC NULLS LAST,p.author_id ASC LIMIT 1`);
    const winner = z
      .object({
        id: z.coerce.number().int().positive(),
        replies: z.coerce.number().int().positive(),
        postIds: z.array(z.coerce.number().int().positive()),
        threadIds: z.array(z.coerce.number().int().positive()),
      })
      .optional()
      .parse(result.rows[0]);
    if (winner) {
      const req = await createLocalReq(
        { req: { transactionID, context: { badgesInternal: true } } },
        payload,
      );
      await processBadgeEvent(
        payload,
        {
          key,
          userId: winner.id,
          type: 'TopCommenter',
          subjectCollection: 'weeklyComments',
          subjectId: week.start.slice(0, 10),
          occurredAt: week.end,
          data: {
            weekStart: week.start,
            weekEnd: week.end,
            replies: winner.replies,
            postIds: winner.postIds.map(String),
            threadIds: winner.threadIds.map(String),
          },
        },
        req,
      );
    }
    await payload.db.commitTransaction(transactionID);
    return winner?.id ?? null;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
