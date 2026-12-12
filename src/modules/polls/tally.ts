import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import type { ForumDb } from '@/modules/forum/transaction';

const groupedVotes = z.array(
  z.object({
    pollId: z.number().int().positive(),
    optionId: z.string(),
    votes: z.number().int().positive(),
    selected: z.boolean(),
  }),
);

// Only call with already-authorized poll IDs. Never expose the individual votes.
export async function pollTally(db: ForumDb, pollIds: number[], viewerId?: number) {
  if (!pollIds.length) return [];
  const ids = sql.join(
    pollIds.map((id) => sql`${id}`),
    sql`,`,
  );
  const result = await db.execute(sql`
    SELECT poll_id AS "pollId", option_id AS "optionId",
           count(*)::int AS votes, bool_or(user_id = ${viewerId ?? 0}) AS selected
      FROM poll_votes
     WHERE poll_id IN (${ids})
     GROUP BY poll_id, option_id
  `);
  return groupedVotes.parse(result.rows);
}
