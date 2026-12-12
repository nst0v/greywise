import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { hasRole } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { requireUser } from '@/modules/auth/guards';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export type ForumDb = Pick<PostgresAdapter['drizzle'], 'execute'>;
export type ForumWriteContext = { payload: Payload; req: PayloadRequest; user: User; db: ForumDb };
export async function forumTransaction<T>(
  headers: Headers,
  run: (context: ForumWriteContext) => Promise<T>,
) {
  const { payload, user } = await requireUser(headers);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new AuthError('unavailable', 503);
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new AuthError('unavailable', 503);
    const db = session.db as ForumDb;
    // Serialize writes by this user while letting another first comment
    // reference the same user as the author of the new linked thread.
    await db.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR NO KEY UPDATE`);
    const req = await createLocalReq(
      {
        user,
        req: {
          headers,
          transactionID,
          context: { forumMutation: true, contentMutation: true, contentDiscussion: true },
        },
      },
      payload,
    );
    const current = await payload.findByID({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (!hasRole(current, ['fan', 'vip', 'moderator', 'artist', 'admin']) || current.anonymizedAt)
      throw new AuthError('forbidden', 403);
    req.user = { ...current, collection: 'users' };
    const result = await run({ payload, req, user: current, db });
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
