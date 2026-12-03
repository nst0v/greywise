import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { AuthError } from '@/modules/auth/errors';
import { syncContentThread } from '@/modules/forum/content-threads';
import { forumTransaction } from '@/modules/forum/transaction';
import { reportReasons } from '@/modules/schema/community-constants';
import { getRateLimitKey } from '@/modules/security/rate-limit';

import { getFanContext, readFanUpload } from './read';

import type { PostgresAdapter } from '@payloadcms/db-postgres';

const interactionSchema = z
  .object({
    id: z.number().int().positive(),
    locale: z.enum(['ru', 'uk']).default('ru'),
    active: z.boolean().optional(),
    reason: z.enum(reportReasons).optional(),
  })
  .strict();
export const fanInteractionNames = ['react', 'favorite', 'report', 'discuss', 'view'] as const;
export async function runFanInteraction(action: string, input: unknown, headers: Headers) {
  if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
  const parsed = interactionSchema.safeParse(input);
  if (!parsed.success || !fanInteractionNames.some((name) => name === action))
    throw new AuthError('validation', 400);
  const data = parsed.data;
  if (action === 'view') {
    const { payload, req } = await getFanContext(headers);
    const upload = await readFanUpload(payload, req, data.id);
    if (upload.status !== 'approved' || upload.isAdult) throw new AuthError('forbidden', 404);
    const identity =
      req.user?.id ??
      createHash('sha256').update(getRateLimitKey(headers, env.TRUST_PROXY_HEADERS)).digest('hex');
    const redis = await getReadyRedis();
    const key = `fan:view:${upload.id}:${identity}`;
    if ((await redis.set(key, '1', 'EX', 1800, 'NX')) !== 'OK') return { ok: true };
    const tx = await payload.db.beginTransaction();
    try {
      const session = tx != null ? payload.db.sessions?.[String(tx)] : undefined;
      if (!session || tx == null) throw new AuthError('unavailable', 503);
      const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
      await db.execute(
        sql`UPDATE fan_uploads SET views_count=coalesce(views_count,0)+1 WHERE id=${upload.id} AND status='approved' AND deleted_at IS NULL AND coalesce(views_count,0)<9007199254740991`,
      );
      await payload.db.commitTransaction(tx);
      return { ok: true };
    } catch (error) {
      if (tx != null) await payload.db.rollbackTransaction(tx);
      await redis.del(key);
      throw error;
    }
  }
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    await db.execute(sql`SELECT id FROM fan_uploads WHERE id=${data.id} FOR UPDATE`);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id: data.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (upload.status !== 'approved' || upload.isAdult) throw new AuthError('forbidden', 404);
    if (action === 'discuss') {
      const thread = await syncContentThread(payload, req, 'fanUploads', upload.id);
      if (!thread) throw new AuthError('forbidden', 404);
      return { ok: true, url: `/${data.locale}/community/t/${thread.id}-discussion` };
    }
    if (action === 'report') {
      if (!data.reason) throw new AuthError('validation', 400);
      const existing = await payload.count({
        collection: 'reports',
        req,
        overrideAccess: false,
        where: {
          reporter: { equals: user.id },
          targetCollection: { equals: 'fanUploads' },
          targetId: { equals: upload.id },
          status: { in: ['pending', 'reviewing'] },
        },
      });
      if (!existing.totalDocs)
        await payload.create({
          collection: 'reports',
          req,
          overrideAccess: false,
          depth: 0,
          data: {
            reporter: user.id,
            targetCollection: 'fanUploads',
            targetId: upload.id,
            reason: data.reason,
            status: 'pending',
            priority: 'normal',
          },
        });
      return { ok: true };
    }
    const collection = action === 'favorite' ? 'favorites' : 'reactions';
    const existing = (
      await payload.find({
        collection,
        req,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: {
          user: { equals: user.id },
          targetCollection: { equals: 'fanUploads' },
          targetId: { equals: upload.id },
          ...(collection === 'reactions' ? { type: { equals: 'heart' } } : {}),
        },
      })
    ).docs[0];
    const active = data.active ?? !existing;
    if (active && !existing)
      await payload.create({
        collection,
        req,
        overrideAccess: false,
        depth: 0,
        data: {
          user: user.id,
          targetCollection: 'fanUploads',
          targetId: upload.id,
          ...(collection === 'reactions' ? { type: 'heart' as const } : {}),
        },
      });
    if (!active && existing)
      await payload.delete({ collection, id: existing.id, req, overrideAccess: false });
    const current = await payload.findByID({
      collection: 'fanUploads',
      id: upload.id,
      req,
      overrideAccess: false,
      depth: 0,
      select: { likesCount: true },
    });
    if (action === 'react' && active && (current.likesCount ?? 0) >= 10)
      await payload.jobs.queue({
        task: 'fan-upload-notify',
        req,
        overrideAccess: true,
        input: { uploadId: upload.id, kind: 'milestone' },
      });
    return { ok: true, active, count: current.likesCount ?? 0 };
  });
}
