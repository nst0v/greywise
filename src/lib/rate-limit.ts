import 'server-only';

import { getRateLimitKey, interpretCounter, writeLimit } from '@/modules/security/rate-limit';

import { env } from './env';
import { getReadyRedis } from './redis';

// INCR and expiry are one operation, so concurrent writers cannot create immortal counters.
const incrementWindow = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

export async function checkWriteRateLimit(headers: Headers) {
  const redis = await getReadyRedis();
  const result: unknown = await redis.eval(
    incrementWindow,
    1,
    getRateLimitKey(headers, env.TRUST_PROXY_HEADERS),
    writeLimit.windowMs,
  );
  return interpretCounter(result);
}
