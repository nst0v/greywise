import 'server-only';

import { getReadyRedis } from '@/lib/redis';
import { AuthError } from '@/modules/auth/errors';
import { requireUser } from '@/modules/auth/guards';
import { canModerateForum } from '@/modules/forum/policy';

import { chatChannel, signalChatChange } from './signals';

const slowKey = `${chatChannel}:slow`;
export async function slowMode() {
  try {
    return Boolean(await (await getReadyRedis()).exists(slowKey));
  } catch {
    // Degraded reads stay available. Writes still require the atomic limiter.
    return false;
  }
}
export async function setSlowMode(active: boolean, headers: Headers) {
  const { user } = await requireUser(headers);
  if (!canModerateForum(user)) throw new AuthError('forbidden', 403);
  const redis = await getReadyRedis();
  if (active) await redis.set(slowKey, '1', 'EX', 900);
  else await redis.del(slowKey);
  await signalChatChange();
  return { active };
}
const script = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - 60000)
local count = redis.call('ZCARD', KEYS[1])
if count >= tonumber(ARGV[2]) then return 0 end
if redis.call('EXISTS', KEYS[2]) == 1 and
   redis.call('ZCOUNT', KEYS[1], now - 15000, '+inf') > 0 then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], 60000)
return 1
`;
export async function checkChatRate(user: { id: number; createdAt: string }) {
  const now = Date.now();
  const limit = now - Date.parse(user.createdAt) < 86400000 ? 5 : 15;
  const redis = await getReadyRedis();
  const result = await redis.eval(
    script,
    2,
    `${chatChannel}:sends:${user.id}`,
    slowKey,
    now,
    limit,
    crypto.randomUUID(),
  );
  if (result !== 1) throw new AuthError('rateLimit', 429);
}
