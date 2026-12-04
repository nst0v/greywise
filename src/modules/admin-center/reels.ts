import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';

import { reelOrderSchema } from './schema';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

export async function reorderReels(
  payload: Payload,
  user: User,
  input: unknown,
  requestHeaders?: Headers,
) {
  if (!isEditor(user)) throw new AuthError('forbidden', 403);
  const parsed = reelOrderSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new AuthError('unavailable', 503);
  try {
    const db = payload.db.sessions?.[String(transactionID)]?.db as
      Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
    if (!db) throw new AuthError('unavailable', 503);
    await db.execute(sql`SELECT id FROM reels ORDER BY id FOR UPDATE`);
    // Give ties distinct positions before changing one paginated slice.
    await db.execute(
      sql`UPDATE reels SET sort=rank.position FROM (SELECT id,row_number() OVER (ORDER BY sort NULLS LAST,id)::integer AS position FROM reels) rank WHERE reels.id=rank.id`,
    );
    const req = await createLocalReq(
      { user, req: { transactionID, ...(requestHeaders ? { headers: requestHeaders } : {}) } },
      payload,
    );
    const current = await payload.find({
      collection: 'reels',
      req,
      user,
      overrideAccess: false,
      depth: 0,
      limit: 30,
      sort: ['sort', 'id'],
      where: { id: { in: parsed.data.ids } },
    });
    if (current.docs.length !== parsed.data.ids.length) throw new AuthError('validation', 400);
    for (const [index, id] of parsed.data.ids.entries()) {
      const position = current.docs[index]?.sort;
      if (typeof position !== 'number') throw new AuthError('validation', 400);
      await payload.update({
        collection: 'reels',
        id,
        req,
        user,
        overrideAccess: false,
        depth: 0,
        data: { sort: position },
      });
    }
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
