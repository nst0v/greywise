import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { badgeFactSchema } from './schemas';

import type { BadgeFact } from './schemas';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export type BadgeDb = Pick<PostgresAdapter['drizzle'], 'execute'>;
export async function badgeTransaction<T>(
  payload: Payload,
  userId: number,
  run: (req: PayloadRequest, db: BadgeDb) => Promise<T>,
  existing?: PayloadRequest,
): Promise<T> {
  const existingId = await existing?.transactionID;
  const transactionID = existingId ?? (await payload.db.beginTransaction());
  if (transactionID == null) throw new Error('Badges require a database transaction.');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Badge transaction unavailable.');
    const db = session.db as BadgeDb;
    await db.execute(sql`SELECT id FROM users WHERE id=${userId} FOR UPDATE`);
    const req =
      existing ??
      (await createLocalReq(
        { req: { transactionID, context: { badgesInternal: true } } },
        payload,
      ));
    const result = await run(req, db);
    if (!existingId) await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    if (!existingId) await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
const factRow = z.object({
  id: z.coerce.number().int().positive(),
  key: z.string(),
  userId: z.coerce.number().int().positive(),
  type: z.string(),
  subjectCollection: z.string(),
  subjectId: z.string(),
  occurredAt: z.coerce.date(),
  revokedAt: z.coerce.date().nullable(),
  data: z.record(z.string(), z.unknown()).nullable(),
});
export async function readBadgeFacts(db: BadgeDb, userId: number): Promise<BadgeFact[]> {
  const facts: BadgeFact[] = [];
  let after = 0;
  for (;;) {
    const result = await db.execute(sql`SELECT id,key,user_id AS "userId",type,
      subject_collection AS "subjectCollection",subject_id AS "subjectId",occurred_at AS "occurredAt",
      revoked_at AS "revokedAt",data FROM badge_events WHERE user_id=${userId} AND id>${after} ORDER BY id LIMIT 500`);
    const rows = z.array(factRow).parse(result.rows);
    for (const row of rows) {
      const actorId = typeof row.data?.actorId === 'number' ? row.data.actorId : undefined;
      const fact = {
        key: row.key,
        userId: row.userId,
        type: row.type,
        subjectCollection: row.subjectCollection,
        subjectId: row.subjectId,
      };
      const parsed = badgeFactSchema.safeParse({
        ...fact,
        occurredAt: row.occurredAt.toISOString(),
        revokedAt: row.revokedAt?.toISOString() ?? null,
        data: row.data ?? undefined,
        actorId,
      });
      // Older ledger event types remain auditable after a catalog change.
      if (parsed.success) facts.push(parsed.data);
      after = row.id;
    }
    if (rows.length < 500) break;
  }
  return facts;
}
