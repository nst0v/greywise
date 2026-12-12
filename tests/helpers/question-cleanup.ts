import { sql } from '@payloadcms/db-postgres';

import type { Payload } from 'payload';

export async function removeQuestionJobs(payload: Payload, ids: number[]) {
  if (!ids.length) return;
  const userIds = sql.join(
    ids.map((id) => sql`${id}`),
    sql`,`,
  );
  await payload.db.drizzle.execute(sql`
      DELETE FROM payload_jobs
      WHERE task_slug='notification-publication' AND input->>'collection'='questionAnswers'
        AND input->>'id' IN (
          SELECT a.id::text FROM question_answers a JOIN fan_questions q ON q.id=a.question_id
          WHERE a.answered_by_id IN (${userIds}) AND q.author_id IN (${userIds})
        )
    `);
}

export async function assertQuestionCleanup(payload: Payload, ids: number[]) {
  if (!ids.length) return;
  const userIds = sql.join(
    ids.map((id) => sql`${id}`),
    sql`,`,
  );
  const remaining = await payload.db.drizzle.execute(sql`
      SELECT id FROM users WHERE id IN (${userIds})
      UNION ALL SELECT id FROM question_answers WHERE answered_by_id IN (${userIds})
      UNION ALL SELECT id FROM fan_questions WHERE author_id IN (${userIds})
      UNION ALL SELECT id FROM question_likes WHERE user_id IN (${userIds})
      UNION ALL SELECT id FROM question_follows WHERE user_id IN (${userIds})
      UNION ALL SELECT id FROM question_bookmarks WHERE user_id IN (${userIds})
    `);
  if (remaining.rows.length) throw new Error('Question fixture cleanup incomplete.');
}
