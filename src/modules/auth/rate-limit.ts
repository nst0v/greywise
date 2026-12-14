import 'server-only';

import { createHash } from 'node:crypto';

import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { getRateLimitKey } from '@/modules/security/rate-limit';

import { AuthError } from './errors';

const windowScript = `
local allowed = 1
for _, key in ipairs(KEYS) do
  local count = redis.call('INCR', key)
  if count == 1 or redis.call('TTL', key) < 0 then redis.call('EXPIRE', key, 60) end
  if count > tonumber(ARGV[1]) then allowed = 0 end
end
return allowed
`;

export async function checkAuthRateLimit(
  headers: Headers,
  email?: string,
  limit = 5,
  scope?: 'logout',
) {
  const ip = getRateLimitKey(headers, env.TRUST_PROXY_HEADERS).replace(
    'rate-limit:write:',
    'auth:ip:',
  );
  const keys = [
    scope === 'logout'
      ? ip.replace('auth:ip:', 'auth:logout:')
      : limit === 5
        ? ip
        : ip.replace('auth:ip:', 'auth:poll:'),
  ];
  if (email)
    keys.push(
      `auth:email:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`,
    );
  try {
    const redis = await getReadyRedis();
    if ((await redis.eval(windowScript, keys.length, ...keys, limit)) !== 1)
      throw new AuthError('rateLimit', 429);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError('unavailable', 503);
  }
}
