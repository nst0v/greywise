import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { hasStaffRole } from '@/modules/identity/policies';

import type { CopyResult } from './copy-actions';
import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

const translatedValue = z.object({ ru: z.unknown().optional(), uk: z.unknown().optional() });

export function missingRussianFields(document: unknown, fields: readonly string[]) {
  const result: Record<string, unknown> = {};
  if (!document || typeof document !== 'object') return result;
  for (const field of fields) {
    const parsed = translatedValue.safeParse(Reflect.get(document, field));
    if (!parsed.success) continue;
    const { ru, uk } = parsed.data;
    if (
      (uk === null || uk === undefined || uk === '') &&
      ru !== null &&
      ru !== undefined &&
      ru !== ''
    )
      result[field] = ru;
  }
  return result;
}

export async function copyMissingRussianFields(
  payload: Payload,
  user: User,
  input: { collection: 'pages' | 'media'; id: number },
): Promise<CopyResult> {
  if (!hasStaffRole(user)) return { ok: false, error: 'forbidden' };
  const transactionID = await payload.db.beginTransaction();
  if (transactionID === null) return { ok: false, error: 'unavailable' };
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Transaction unavailable');
    // Serialize copy with concurrent edits, so existing Ukrainian content is never overwritten.
    const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await transaction.execute(
      sql`SELECT id FROM ${sql.identifier(input.collection)} WHERE id = ${input.id} FOR UPDATE`,
    );
    const req = await createLocalReq({ user, req: { transactionID } }, payload);
    const document = await payload.findByID({
      collection: input.collection,
      id: input.id,
      locale: 'all',
      fallbackLocale: false,
      overrideAccess: false,
      user,
      req,
      depth: 0,
    });
    const fields =
      input.collection === 'pages'
        ? ['title', 'slug', 'body', 'seoTitle', 'seoDescription']
        : ['alt'];
    const hasRussianSource = fields.some((field) => {
      const parsed = translatedValue.safeParse(Reflect.get(document, field));
      return (
        parsed.success &&
        parsed.data.ru !== undefined &&
        parsed.data.ru !== null &&
        parsed.data.ru !== ''
      );
    });
    if (!hasRussianSource) {
      await payload.db.commitTransaction(transactionID);
      return { ok: false, error: 'missing' };
    }
    const data = missingRussianFields(document, fields);
    if (Object.keys(data).length === 0) {
      await payload.db.commitTransaction(transactionID);
      return { ok: true, copied: false };
    }
    await payload.update({
      collection: input.collection,
      id: input.id,
      locale: 'uk',
      fallbackLocale: false,
      overrideAccess: false,
      user,
      req,
      data,
      depth: 0,
    });
    await payload.db.commitTransaction(transactionID);
    return { ok: true, copied: true };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
