import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { portal } from '@/config/portal';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';

import { verifyAppealToken } from './appeal-token';
import { submitAppeal } from './appeals';
import { parseSafety, safetyLocale } from './schemas';

import type { ForumDb } from '@/modules/forum/transaction';

const schema = z
  .object({
    token: z.string().min(1).max(1024),
    message: z.string().trim().min(1).max(4000),
    locale: safetyLocale,
  })
  .strict();
export async function submitTokenAppeal(input: unknown, headers: Headers) {
  const data = parseSafety(schema, input);
  const token = verifyAppealToken(data.token, env.PAYLOAD_SECRET, portal.legal.appealLinkHours);
  if (!token) throw new AuthError('expired', 410);
  const payload = await getPayloadClient();
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new AuthError('unavailable', 503);
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new AuthError('unavailable', 503);
    const db = session.db as ForumDb;
    await db.execute(sql`SELECT id FROM users WHERE id=${token.userId} FOR UPDATE`);
    const req = await createLocalReq(
      {
        req: {
          headers,
          transactionID,
          context: { safetyMutation: true, safetyAppealUser: token.userId },
        },
      },
      payload,
    );
    const user = await payload.findByID({
      collection: 'users',
      id: token.userId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (user.deletedAt || user.anonymizedAt) throw new AuthError('expired', 410);
    const result = await submitAppeal(
      { payload, req, user, db },
      { action: token.actionId, message: data.message, locale: data.locale },
    );
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
