import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { day, questionQuota } from './policy';

import type { ForumDb } from '@/modules/forum/transaction';

// This aggregate includes moderation and deletion tombstones, which public collection reads omit.
export async function readQuota(db: ForumDb, userId: number, now = Date.now()) {
  const result = await db.execute(sql`SELECT created_at FROM fan_questions WHERE author_id=${userId}
    AND created_at>${new Date(now - day).toISOString()}::timestamptz ORDER BY created_at DESC LIMIT 2`);
  return questionQuota(
    result.rows.map((row) => z.coerce.date().parse(row.created_at).toISOString()),
    now,
  );
}
