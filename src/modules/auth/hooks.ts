import { sql } from '@payloadcms/db-postgres';
import { APIError } from 'payload';
import { z } from 'zod';

import { portal } from '@/config/portal';

import { auditAuth } from './audit';
import { assertSafePassword } from './password';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type {
  CollectionAfterLoginHook,
  CollectionBeforeLoginHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
} from 'payload';

export const validatePassword: CollectionBeforeValidateHook = async ({ data, req }) => {
  const password: unknown = data?.password;
  if (typeof password === 'string' && password !== '' && !req.context.skipPasswordBreachCheck)
    await assertSafePassword(password);
  return data;
};

export function canReactivate(
  user: Pick<User, 'deletedAt' | 'anonymizedAt' | 'bannedAt'>,
  now = Date.now(),
) {
  return (
    !user.bannedAt &&
    !user.anonymizedAt &&
    (!user.deletedAt ||
      now - new Date(user.deletedAt).getTime() < portal.deletionGraceDays * 86400000)
  );
}

export const beforeFanLogin: CollectionBeforeLoginHook<User> = async ({ user, req }) => {
  if (!canReactivate(user) || user.emailLoginEnabled === false)
    throw new APIError('credentials', 401);
  if (user.deletedAt) {
    await req.payload.db.updateOne({
      collection: 'users',
      id: user.id,
      data: { deletedAt: null },
      req,
      returning: false,
    });
    user.deletedAt = null;
    await auditAuth(req.payload, user.id, 'reactivated', {}, req);
  }
  return user;
};
export const afterFanLogin: CollectionAfterLoginHook<User> = async ({ user, req }) => {
  await auditAuth(req.payload, user.id, 'emailLogin', {}, req);
  return user;
};

export const rotatePasswordSessions: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  if (operation !== 'update' || typeof data.password !== 'string' || data.password === '')
    return data;
  const transactionID = await req.transactionID;
  const session = transactionID ? req.payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new APIError('unavailable', 503);
  const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
  const result = await transaction.execute(
    sql`UPDATE users SET session_version = coalesce(session_version, 0) + 1 WHERE id = ${originalDoc.id} RETURNING session_version`,
  );
  const row = z
    .object({ session_version: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER) })
    .parse(result.rows[0]);
  return { ...data, sessionVersion: row.session_version, sessions: [] };
};
