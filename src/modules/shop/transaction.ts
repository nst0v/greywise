import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { paymentTransaction } from '@/modules/payments/transaction';

import { cartTokenSchema, ShopError } from './schema';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export type ShopDb = Pick<PostgresAdapter['drizzle'], 'execute'>;
export async function shopTransaction<T>(
  payload: Payload,
  user: User | null,
  token: string,
  run: (req: PayloadRequest, db: ShopDb) => Promise<T>,
): Promise<T> {
  if (!cartTokenSchema.safeParse(token).success) throw new ShopError('validation');
  const work = async (req: PayloadRequest, db: ShopDb) => {
    req.context.shopMutation = true;
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${token}, 71))`);
    return run(req, db);
  };
  if (user) return paymentTransaction(payload, user, work);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Shop transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Shop transaction unavailable');
    const req = await createLocalReq(
      { req: { transactionID, context: { shopMutation: true } } },
      payload,
    );
    const result = await work(req, session.db as ShopDb);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
