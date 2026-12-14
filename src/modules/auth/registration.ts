import 'server-only';

import { createHash, createHmac, randomInt, randomUUID } from 'node:crypto';

import { createLocalReq } from 'payload';

import { portal } from '@/config/portal';
import { localeConfig } from '@/i18n/config';
import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { unsafeProfileText } from '@/modules/account/profile-safety';

import { auditAuth } from './audit';
import { renderRegistrationEmail } from './email';
import { AuthError } from './errors';
import { assertSafePassword } from './password';
import { getRegistrationTerms } from './registration-terms';
import { issueSession } from './sessions';

import type { Registration } from './schema';
import type { Payload } from 'payload';

function registrationKey(email: string) {
  return `auth:registration:${createHash('sha256').update(email).digest('hex')}`;
}

// Bind the code to the credentials that passed the breach check. Redis only sees the MAC.
function proof(data: Registration, code: string) {
  return createHmac('sha256', env.PAYLOAD_SECRET)
    .update(
      JSON.stringify([
        'registration-v2',
        data.email,
        data.password,
        data.locale,
        data.nickname,
        data.birthDate,
        data.instagram,
        data.gender,
        data.consentPdVersion,
        data.consentRulesVersion,
        code,
      ]),
    )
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

async function assertProfile(payload: Payload, data: Registration) {
  const versions = await getRegistrationTerms(payload, data.locale);
  if (
    versions.consentPdVersion !== data.consentPdVersion ||
    versions.consentRulesVersion !== data.consentRulesVersion
  ) {
    throw new AuthError('rulesRequired', 409);
  }
  const matches = await payload.count({
    collection: 'users',
    where: { nickname: { equals: data.nickname } },
    overrideAccess: true,
  });
  if (matches.totalDocs) throw new AuthError('nicknameTaken', 409);
  const req = await createLocalReq({ locale: data.locale }, payload);
  if (await unsafeProfileText(payload, req, { nickname: data.nickname }))
    throw new AuthError('invalidNickname');
}

export async function requestRegistrationCode(payload: Payload, data: Registration) {
  await assertProfile(payload, data);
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
  await assertProfile(payload, data);
  const now = new Date().toISOString();
  const user = await payload
    .create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      req: { headers },
      context: { skipPasswordBreachCheck: true },
      data: {
        nickname: data.nickname,
        email: data.email,
        password: data.password,
        _verified: true,
        emailLoginEnabled: true,
        locale: data.locale,
        currency: localeConfig[data.locale].currency,
        roles: ['fan'],
        timezone: 'UTC',
        birthDate: data.birthDate,
        birthYear: Number(data.birthDate.slice(0, 4)),
        instagram: data.instagram || null,
        gender: data.gender,
        ageConfirmedAt: now,
        ageConfirmedMinimum: portal.minAge,
        consentPdAt: now,
        consentRulesAt: now,
        consentPdVersion: data.consentPdVersion,
        consentRulesVersion: data.consentRulesVersion,
        onboardingCompletedAt: now,
      },
      depth: 0,
    })
    .catch(async (error: unknown) => {
      // Two confirmed addresses can claim a previously free nickname concurrently.
      const conflict = await payload.find({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        limit: 2,
        select: { email: true, nickname: true },
        where: { or: [{ email: { equals: data.email } }, { nickname: { equals: data.nickname } }] },
      });
      if (conflict.docs.some((row) => row.email === data.email))
        throw new AuthError('alreadyRegistered', 409);
      if (conflict.totalDocs) throw new AuthError('nicknameTaken', 409);
      throw error;
    });
  await auditAuth(payload, user.id, 'onboarding.completed', {
    consentPdVersion: data.consentPdVersion,
    consentRulesVersion: data.consentRulesVersion,
  });
  const session = await issueSession(payload, user, false, headers);
  return { body: { ok: true, next: `/${data.locale}/account` }, cookie: session.cookie } as const;
}
