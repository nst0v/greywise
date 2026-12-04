import 'server-only';

import { createHash } from 'node:crypto';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';

import type { Where } from 'payload';

const count = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const countsSchema = z.object({ users: count, tracks: count, posts: count }).strict();
export const homeStatsCacheKey = `public:home-stats:v1:${createHash('sha256').update(env.DATABASE_URI).digest('hex')}`;

export async function getHomeCounts(publishedWhere: Where) {
  const redis = await getReadyRedis().catch(() => undefined);
  const cached = await redis?.get(homeStatsCacheKey).catch(() => undefined);
  if (cached && cached.length <= 256) {
    try {
      const parsed = countsSchema.safeParse(JSON.parse(cached));
      if (parsed.success) return parsed.data;
    } catch {
      // Corrupt cache entries are replaced by validated database counts.
    }
  }
  const payload = await getPayloadClient();
  const [users, tracks, posts] = await Promise.all([
    payload.count({
      collection: 'users',
      overrideAccess: true,
      where: {
        and: [
          { deletedAt: { exists: false } },
          { bannedAt: { exists: false } },
          { anonymizedAt: { exists: false } },
        ],
      },
    }),
    payload.count({ collection: 'tracks', overrideAccess: false, where: publishedWhere }),
    payload.count({ collection: 'posts', overrideAccess: false, where: publishedWhere }),
  ]);
  const counts = countsSchema.parse({
    users: users.totalDocs,
    tracks: tracks.totalDocs,
    posts: posts.totalDocs,
  });
  if (redis && cached !== undefined)
    await redis.set(homeStatsCacheKey, JSON.stringify(counts), 'EX', 60).catch(() => undefined);
  return counts;
}
