import 'server-only';

import { getReadyRedis } from '@/lib/redis';
import { AuthError } from '@/modules/auth/errors';

import { forumPostingLimits } from './policy';

const script = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - 3600000)
local minute = redis.call('ZCOUNT', KEYS[1], now - 60000, '+inf')
local hour = redis.call('ZCARD', KEYS[1])
if minute >= tonumber(ARGV[2]) or hour >= tonumber(ARGV[3]) then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('PEXPIRE', KEYS[1], 3600000)
return 1
`;
export async function checkForumPostRate(user: { id: number; createdAt: string }) {
  const now = Date.now();
  const limit = forumPostingLimits(user.createdAt, now);
  try {
    const redis = await getReadyRedis();
    if (
      (await redis.eval(
        script,
        1,
        `forum:posts:${user.id}`,
        now,
        limit.minute,
        limit.hour,
        crypto.randomUUID(),
      )) !== 1
    )
      throw new AuthError('rateLimit', 429);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError('unavailable', 503);
  }
}
