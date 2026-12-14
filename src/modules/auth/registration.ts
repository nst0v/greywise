import 'server-only';

import { createHash, createHmac, randomInt, randomUUID } from 'node:crypto';

import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';

import { renderRegistrationEmail } from './email';
import { AuthError } from './errors';
import { assertSafePassword } from './password';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

type Registration = { email: string; password: string; locale: Locale };

function registrationKey(email: string) {
  return `auth:registration:${createHash('sha256').update(email).digest('hex')}`;
}

// Bind the code to the credentials that passed the breach check. Redis only sees the MAC.
function proof({ email, password }: Registration, code: string) {
  return createHmac('sha256', env.PAYLOAD_SECRET)
    .update(JSON.stringify(['registration', email, password, code]))
    .digest('hex');
}

const activateCode = `
if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'proof', ARGV[2], 'attempts', 5)
redis.call('EXPIRE', KEYS[1], 600)
return 1
`;

const consumeCode = `
local stored = redis.call('HGET', KEYS[1], 'proof')
if not stored then return 0 end
if stored == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return 1
end
if redis.call('HINCRBY', KEYS[1], 'attempts', -1) <= 0 then redis.call('DEL', KEYS[1]) end
return 0
`;

export async function requestRegistrationCode(payload: Payload, data: Registration) {
  await assertSafePassword(data.password);
  const redis = await getReadyRedis();
  const key = registrationKey(data.email);
  const cooldown = `${key}:send`;
  const requestId = randomUUID();
  if (!(await redis.set(cooldown, requestId, 'EX', 60, 'NX')))
    throw new AuthError('rateLimit', 429);

  const code = randomInt(1_000_000).toString().padStart(6, '0');
  const message = await renderRegistrationEmail(data.locale, code);
  await payload.sendEmail({ to: data.email, ...message });
  // A failed or delayed resend must not displace a newer code.
  if ((await redis.eval(activateCode, 2, key, cooldown, requestId, proof(data, code))) !== 1)
    throw new AuthError('unavailable', 503);
  return { body: { ok: true, sent: true } } as const;
}

export async function confirmRegistration(
  payload: Payload,
  data: Registration & { code: string },
  headers: Headers,
) {
  const redis = await getReadyRedis();
  const accepted = await redis.eval(
    consumeCode,
    1,
    registrationKey(data.email),
    proof(data, data.code),
  );
  if (accepted !== 1) throw new AuthError('invalidCode');

  // Only the mailbox owner can learn that an account already exists.
  const existing = await payload.count({
    collection: 'users',
    where: { email: { equals: data.email } },
    overrideAccess: true,
  });
  if (existing.totalDocs) throw new AuthError('alreadyRegistered', 409);
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    req: { headers },
    context: { skipPasswordBreachCheck: true },
    data: {
      nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
      email: data.email,
      password: data.password,
      _verified: true,
      emailLoginEnabled: true,
      locale: data.locale,
      currency: 'EUR',
      roles: ['fan'],
      timezone: 'UTC',
    },
    depth: 0,
  });
  return { body: { ok: true, next: `/${data.locale}/auth/login?verified=1` } } as const;
}
