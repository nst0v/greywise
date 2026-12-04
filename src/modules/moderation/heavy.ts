import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { imageModerator } from './image';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

const heavyInput = z
  .object({
    collection: z.enum(['threads', 'posts_forum']),
    recordId: z.number().int().positive(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
  })
  .strict();

export async function runHeavyModeration(payload: Payload, rawInput: unknown) {
  const input = heavyInput.parse(rawInput);
  const collection = input.collection === 'threads' ? 'threads' : 'posts_forum';
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Moderation transaction unavailable.');
  try {
    const localReq = await createLocalReq(
      { req: { transactionID, context: { forumModeration: true } } },
      payload,
    );
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Moderation lock unavailable.');
    await (session.db as Pick<PostgresAdapter['drizzle'], 'execute'>).execute(
      sql`SELECT id FROM ${sql.identifier(collection)} WHERE id=${input.recordId} FOR UPDATE`,
    );
    const doc = (
      await payload.find({
        collection,
        req: localReq,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { id: { equals: input.recordId } },
      })
    ).docs[0];
    if (
      doc &&
      !doc.deletedAt &&
      !doc.moderationApprovedAt &&
      doc.moderationFingerprint === input.fingerprint &&
      doc.images?.length
    ) {
      const verdict = await imageModerator.check({ collection, id: doc.id });
      if (verdict !== 'clear')
        await payload.update({
          collection,
          id: doc.id,
          req: localReq,
          overrideAccess: true,
          depth: 0,
          data: {
            status:
              verdict === 'unsafe' ? 'hidden' : doc.status === 'hidden' ? 'hidden' : 'pending',
            moderationPriority: verdict === 'unsafe' ? 1 : doc.moderationPriority,
            ...(verdict === 'unsafe'
              ? {
                  moderationReasons: [
                    ...(Array.isArray(doc.moderationReasons) ? doc.moderationReasons : []),
                    { code: 'imageUnsafe', category: 'other', severity: 'hide' },
                  ],
                }
              : {}),
          },
        });
    }
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
