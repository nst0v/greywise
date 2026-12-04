import 'server-only';

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { generateCookie, parseCookies } from 'payload';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { auditAuth } from '@/modules/auth/audit';
import { AuthError } from '@/modules/auth/errors';
import { issueSession, lockAuthUser } from '@/modules/auth/sessions';

import { needsSecondFactor } from './navigation';
import { decryptTotp, encryptTotp, newTotpSecret, recoveryHash, verifyTotp } from './totp';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const cookieName = 'greywiese-second-factor';
const challengeSchema = z.object({
  userId: z.number(),
  version: z.number(),
  remember: z.boolean(),
  secret: z.string().optional(),
});
const fieldsSchema = z.object({
  totpEnabled: z.boolean().nullish(),
  totpSecret: z.string().nullish(),
  totpLastCounter: z.number().nullish(),
  totpRecoveryHashes: z.array(z.string()).nullish(),
});
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function challengeKey(token: string) {
  return `auth:second-factor:${digest(token)}`;
}
function challengeCookie(value: string, seconds: number) {
  const cookie = generateCookie({
    name: cookieName,
    value,
    httpOnly: true,
    sameSite: 'Lax',
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://'),
    path: '/',
    maxAge: seconds,
    returnCookieAsObject: false,
  });
  if (typeof cookie !== 'string') throw new AuthError('unavailable', 503);
  return cookie;
}
function proofSignature(body: string, secret: string) {
  return createHmac('sha256', secret).update(`second-factor:${body}`).digest('base64url');
}
function makeProof(payload: Payload, user: User) {
  const body = Buffer.from(
    JSON.stringify({ id: user.id, version: user.sessionVersion ?? 0, exp: Date.now() + 60_000 }),
  ).toString('base64url');
  return `${body}.${proofSignature(body, payload.secret)}`;
}
export function validSecondFactorProof(payload: Payload, user: User, proof?: string) {
  if (!proof) return false;
  const [body, signature] = proof.split('.');
  if (!body || !signature) return false;
  const expected = proofSignature(body, payload.secret);
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    return false;
  try {
    const data = z
      .object({ id: z.number(), version: z.number(), exp: z.number() })
      .parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
    return (
      data.id === user.id &&
      data.version === (user.sessionVersion ?? 0) &&
      data.exp > Date.now() &&
      fieldsSchema.parse(user).totpEnabled === true
    );
  } catch {
    return false;
  }
}
export async function beginSecondFactor(payload: Payload, user: User, remember: boolean) {
  if (!needsSecondFactor(user)) throw new AuthError('forbidden', 403);
  const fresh = await payload.findByID({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    showHiddenFields: true,
    depth: 0,
  });
  if (
    fresh.bannedAt ||
    fresh.deletedAt ||
    fresh.anonymizedAt ||
    fresh.sessionVersion !== user.sessionVersion
  )
    throw new AuthError('credentials', 401);
  const state = fieldsSchema.parse(fresh);
  const token = randomBytes(32).toString('hex');
  const challenge = {
    userId: fresh.id,
    version: fresh.sessionVersion ?? 0,
    remember,
    ...(!state.totpEnabled ? { secret: encryptTotp(newTotpSecret(), payload.secret) } : {}),
  };
  await (await getReadyRedis()).set(challengeKey(token), JSON.stringify(challenge), 'EX', 300);
  return {
    body: { ok: true, secondFactorRequired: true, next: `/admin/security?locale=${fresh.locale}` },
    cookie: challengeCookie(token, 300),
  };
}
export async function readSecondFactorChallenge(headers: Headers) {
  const token = parseCookies(headers).get(cookieName);
  if (!token || !/^[a-f0-9]{64}$/u.test(token)) throw new AuthError('expired');
  const raw = await (await getReadyRedis()).get(challengeKey(token));
  if (!raw) throw new AuthError('expired');
  return { token, challenge: challengeSchema.parse(JSON.parse(raw)) };
}
export async function secondFactorDetails(payload: Payload, headers: Headers) {
  const { challenge } = await readSecondFactorChallenge(headers);
  const user = await payload.findByID({
    collection: 'users',
    id: challenge.userId,
    overrideAccess: true,
    depth: 0,
  });
  const secret = challenge.secret ? decryptTotp(challenge.secret, payload.secret) : null;
  return {
    enrollment: Boolean(secret),
    secret,
    uri: secret
      ? `otpauth://totp/${encodeURIComponent(`greywiese:${user.email}`)}?secret=${secret}&issuer=greywiese&algorithm=SHA1&digits=6&period=30`
      : null,
  };
}
export async function completeSecondFactor(payload: Payload, headers: Headers, code: string) {
  const { token, challenge } = await readSecondFactorChallenge(headers);
  const redis = await getReadyRedis();
  const attempts = await redis.eval(
    `local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], 300) end; return count`,
    1,
    `auth:second-factor:attempts:${challenge.userId}`,
  );
  if (typeof attempts !== 'number' || attempts > 5) throw new AuthError('rateLimit', 429);
  const result = await lockAuthUser(payload, challenge.userId, async (user, req) => {
    const state = fieldsSchema.parse(user);
    if (
      !needsSecondFactor(user) ||
      user.sessionVersion !== challenge.version ||
      user.bannedAt ||
      user.deletedAt ||
      user.anonymizedAt
    )
      throw new AuthError('expired');
    const enrollment = !state.totpEnabled;
    if (enrollment !== Boolean(challenge.secret)) throw new AuthError('expired');
    const encrypted = enrollment ? challenge.secret : state.totpSecret;
    if (!encrypted) throw new AuthError('credentials', 401);
    const secret = decryptTotp(encrypted, payload.secret);
    const counter = verifyTotp(secret, code, state.totpLastCounter ?? -1);
    const recoveryIndex = enrollment
      ? -1
      : (state.totpRecoveryHashes ?? []).indexOf(recoveryHash(code));
    if (counter === null && recoveryIndex < 0) throw new AuthError('credentials', 401);
    const recoveryCodes = enrollment
      ? Array.from({ length: 10 }, () => randomBytes(10).toString('hex'))
      : [];
    await payload.db.updateOne({
      collection: 'users',
      id: user.id,
      req,
      returning: false,
      data: {
        totpEnabled: true,
        totpSecret: encrypted,
        totpLastCounter: counter ?? state.totpLastCounter,
        totpRecoveryHashes: enrollment
          ? recoveryCodes.map(recoveryHash)
          : (state.totpRecoveryHashes ?? []).filter((_, index) => index !== recoveryIndex),
      },
    });
    await auditAuth(
      payload,
      user.id,
      enrollment
        ? 'secondFactorEnrolled'
        : recoveryIndex >= 0
          ? 'secondFactorRecovery'
          : 'secondFactorVerified',
      {},
      req,
    );
    return { user: { ...user, totpEnabled: true }, recoveryCodes };
  });
  await (await getReadyRedis()).del(challengeKey(token));
  const session = await issueSession(
    payload,
    result.user,
    challenge.remember,
    headers,
    undefined,
    makeProof(payload, result.user),
  );
  return {
    body: { ok: true, next: '/admin', recoveryCodes: result.recoveryCodes },
    cookie: session.cookie,
    extraCookies: [challengeCookie('', 0)],
  };
}
