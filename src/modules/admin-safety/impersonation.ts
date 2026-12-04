import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { extractJWT, generateCookie, parseCookies } from 'payload';
import { z } from 'zod';

import { isStaff } from '@/access';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { auditAuth } from '@/modules/auth/audit';
import { readSessionClaims } from '@/modules/auth/claims';
import { AuthError } from '@/modules/auth/errors';
import { requireRole } from '@/modules/auth/guards';
import { issueSession, lockAuthUser } from '@/modules/auth/sessions';

import type { Payload } from 'payload';

const restoreCookie = 'greywiese-support-restore';
const restoreSchema = z.object({
  token: z.string(),
  targetId: z.number().int().positive(),
  sid: z.string(),
  expiresAt: z.number(),
});
function restoreSignature(payload: Payload, body: string) {
  return createHmac('sha256', payload.secret).update(`support-restore:${body}`).digest('base64url');
}
function signRestore(payload: Payload, token: string, targetId: number, sid: string) {
  const body = Buffer.from(
    JSON.stringify({ token, targetId, sid, expiresAt: Date.now() + 900_000 }),
  ).toString('base64url');
  return `${body}.${restoreSignature(payload, body)}`;
}
function readRestore(payload: Payload, value: string) {
  const [body, signature] = value.split('.');
  if (!body || !signature) throw new AuthError('forbidden', 403);
  const expected = restoreSignature(payload, body);
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    throw new AuthError('forbidden', 403);
  try {
    const result = restoreSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
    if (result.expiresAt <= Date.now()) throw new Error('expired');
    return result;
  } catch {
    throw new AuthError('expired');
  }
}
function supportCookie(value: string, seconds: number) {
  const cookie = generateCookie({
    name: restoreCookie,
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
export async function beginImpersonation(headers: Headers, targetId: number, reason: string) {
  const { payload, user } = await requireRole(headers, ['admin']);
  const original = extractJWT({ headers, payload });
  const claims = readSessionClaims(original);
  if (!original || !claims?.secondFactor || claims.impersonatedBy || targetId === user.id)
    throw new AuthError('forbidden', 403);
  const target = await payload.findByID({
    collection: 'users',
    id: targetId,
    overrideAccess: false,
    user,
    depth: 0,
  });
  if (
    isStaff(target) ||
    target.bannedAt ||
    target.deletedAt ||
    target.anonymizedAt ||
    !target._verified
  )
    throw new AuthError('forbidden', 403);
  await auditAuth(payload, user.id, 'impersonationStarted', { targetId, reason });
  const session = await issueSession(payload, target, false, headers, undefined, undefined, {
    actorId: user.id,
    actorSid: claims.sid,
    actorVersion: claims.sessionVersion,
  });
  const delegated = readSessionClaims(session.token);
  if (!delegated) throw new AuthError('unavailable', 503);
  return {
    body: { ok: true, next: `/${target.locale}/account` },
    cookie: session.cookie,
    extraCookies: [supportCookie(signRestore(payload, original, target.id, delegated.sid), 900)],
  };
}
export async function endImpersonation(headers: Headers) {
  const payload = await getPayloadClient();
  const capability = parseCookies(headers).get(restoreCookie);
  if (!capability) throw new AuthError('forbidden', 403);
  const original = readRestore(payload, capability);
  const restoredHeaders = new Headers(headers);
  restoredHeaders.delete('cookie');
  restoredHeaders.set('authorization', `JWT ${original.token}`);
  const restored = await payload.auth({ headers: restoredHeaders });
  if (!restored.user || !restored.user.roles.includes('admin'))
    throw new AuthError('forbidden', 403);
  await lockAuthUser(payload, original.targetId, async (target, req) => {
    await payload.db.updateOne({
      collection: 'users',
      id: target.id,
      req,
      data: { sessions: (target.sessions ?? []).filter((entry) => entry.id !== original.sid) },
      returning: false,
    });
  });
  await auditAuth(payload, restored.user.id, 'impersonationEnded', {
    targetId: original.targetId,
  });
  const config = payload.collections.users?.config;
  if (!config) throw new AuthError('unavailable', 503);
  const cookie = generateCookie({
    name: `${payload.config.cookiePrefix}-token`,
    value: original.token,
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.auth.cookies.secure,
    path: '/',
    returnCookieAsObject: false,
  });
  if (typeof cookie !== 'string') throw new AuthError('unavailable', 503);
  return { body: { ok: true, next: '/admin' }, cookie, extraCookies: [supportCookie('', 0)] };
}
