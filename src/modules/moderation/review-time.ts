import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { portal } from '@/config/portal';

import type { Payload } from 'payload';

export async function averageReviewMinutes(payload: Payload, now = Date.now()): Promise<number> {
  const result = await payload.db.drizzle.execute(sql`
    WITH submissions AS (
      SELECT 'threads'::text AS collection, id,
        greatest(created_at, coalesce(edited_at, created_at)) AS submitted_at FROM threads
      UNION ALL
      SELECT 'posts_forum'::text, id,
        greatest(created_at, coalesce(edited_at, created_at)) FROM posts_forum
      UNION ALL
      SELECT 'fanUploads'::text, id, created_at FROM fan_uploads
      UNION ALL
      SELECT 'fanQuestions'::text, id, created_at FROM fan_questions
      UNION ALL
      SELECT 'chatMessages'::text, id, created_at FROM chat_messages
    ), first_decisions AS (
      SELECT DISTINCT ON (a.target_collection, a.target_id)
        a.created_at AS reviewed_at, s.submitted_at
      FROM moderation_actions a
      INNER JOIN submissions s ON s.collection=a.target_collection::text AND s.id=a.target_id
      WHERE a.action IN ('approve', 'hide', 'delete')
        AND a.created_at>=s.submitted_at AND a.created_at<=${new Date(now).toISOString()}::timestamptz
      ORDER BY a.target_collection, a.target_id, a.created_at, a.id
    ), recent AS (
      SELECT extract(epoch FROM (reviewed_at-submitted_at))/60.0 AS minutes
      FROM first_decisions
      WHERE reviewed_at>=${new Date(now - 30 * 86400000).toISOString()}::timestamptz
      ORDER BY reviewed_at DESC LIMIT 100
    )
    SELECT avg(minutes) AS average_minutes FROM recent
  `);
  const raw = result.rows[0]?.average_minutes;
  const minutes = Number(raw);
  return raw !== null && raw !== undefined && Number.isFinite(minutes) && minutes >= 0
    ? Math.max(1, Math.ceil(minutes))
    : portal.moderation.averageReviewMinutes;
}
