import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { AuthError } from '@/modules/auth/errors';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export async function paymentTransaction<T>(
  payload: Payload,
  user: User | number,
  run: (req: PayloadRequest, db: Pick<PostgresAdapter['drizzle'], 'execute'>) => Promise<T>,
): Promise<T> {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Payment transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Payment transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(
      sql`SELECT id FROM users WHERE id=${typeof user === 'number' ? user : user.id} FOR UPDATE`,
    );
    const req = await createLocalReq(
      {
        ...(typeof user === 'number' ? {} : { user }),
        req: { transactionID, context: { paymentsMutation: true } },
      },
      payload,
    );
    if (typeof user !== 'number') {
      const current = await payload.findByID({
        collection: 'users',
        id: user.id,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (current.bannedAt || current.deletedAt || current.anonymizedAt)
        throw new AuthError('forbidden', 403);
      req.user = { ...current, collection: 'users' };
    }
    const result = await run(req, db);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
export function relationId(value: number | { id: number }): number {
  return typeof value === 'number' ? value : value.id;
}
