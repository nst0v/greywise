import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { getRateLimitKey } from '@/modules/security/rate-limit';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export async function recordForumView(
  payload: Payload,
  req: PayloadRequest,
  id: number,
): Promise<void> {
  const identity =
    req.user?.id ??
    createHash('sha256')
      .update(getRateLimitKey(req.headers, env.TRUST_PROXY_HEADERS))
      .digest('hex');
  // View counters must not make an otherwise readable thread unavailable.
  const redis = await getReadyRedis().catch(() => undefined);
  if (!redis) return;
  const recorded = await redis
    .set(`forum:view:${id}:${identity}`, '1', 'EX', 1800, 'NX')
    .catch(() => null);
  if (recorded !== 'OK') return;
  const tx = await payload.db.beginTransaction();
  if (tx == null) throw new Error('Forum view transaction unavailable');
  try {
    const session = payload.db.sessions?.[String(tx)];
    if (!session) throw new Error('Forum view transaction unavailable');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(
      sql`UPDATE threads SET views_count=coalesce(views_count,0)+1 WHERE id=${id} AND coalesce(views_count,0)<9007199254740991`,
    );
    await payload.db.commitTransaction(tx);
  } catch (error) {
    await payload.db.rollbackTransaction(tx);
    await redis.del(`forum:view:${id}:${identity}`);
    throw error;
  }
}
