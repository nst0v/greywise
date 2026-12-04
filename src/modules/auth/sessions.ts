import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import {
  createLocalReq,
  extractJWT,
  generateCookie,
  generateExpiredPayloadCookie,
  getFieldsToSign,
  jwtSign,
} from 'payload';

import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { validSecondFactorProof } from '@/modules/admin-safety/second-factor';

import { auditAuth } from './audit';
import { readSessionClaims } from './claims';
import { AuthError } from './errors';

import type { User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

export const rememberedSessionSeconds = 30 * 24 * 60 * 60;
export const ordinarySessionSeconds = 60 * 60;

function tokenCookie(payload: Payload, token: string, seconds: number, remember: boolean) {
  const config = payload.collections.users?.config;
  if (!config) throw new AuthError('unavailable', 503);
  const cookie = generateCookie({
    name: `${payload.config.cookiePrefix}-token`,
    value: token,
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.auth.cookies.secure,
    path: '/',
    ...(remember ? { maxAge: seconds } : {}),
    returnCookieAsObject: false,
  });
  if (typeof cookie !== 'string') throw new AuthError('unavailable', 503);
  return cookie;
}
export function expiredSessionCookie(payload: Payload) {
  const config = payload.collections.users?.config;
  if (!config) throw new AuthError('unavailable', 503);
  return generateExpiredPayloadCookie({
    returnCookieAsObject: false,
    collectionAuthConfig: config.auth,
    cookiePrefix: payload.config.cookiePrefix,
  });
}

export async function lockAuthUser<T>(
  payload: Payload,
  userId: number,
  work: (
    user: User,
    req: PayloadRequest,
    transaction: Pick<PostgresAdapter['drizzle'], 'execute'>,
  ) => Promise<T>,
) {
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new AuthError('unavailable', 503);
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new AuthError('unavailable', 503);
    const transaction = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await transaction.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
    const req = await createLocalReq({ req: { transactionID } }, payload);
    const fresh = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      showHiddenFields: true,
      depth: 0,
      req,
    });
    const result = await work(fresh, req, transaction);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

export async function issueSession(
  payload: Payload,
  user: User,
  remember: boolean,
  headers: Headers,
  unusedToken?: string,
  secondFactorProof?: string,
  impersonation?: { actorId: number; actorSid: string; actorVersion: number },
) {
  const seconds = impersonation
    ? 900
    : remember
      ? rememberedSessionSeconds
      : ordinarySessionSeconds;
  const previous = readSessionClaims(extractJWT({ headers, payload }));
  const unused = readSessionClaims(unusedToken);
  const session = await lockAuthUser(payload, user.id, async (fresh, req) => {
    if (
      fresh.bannedAt ||
      fresh.deletedAt ||
      fresh.anonymizedAt ||
      !fresh._verified ||
      (fresh.lockUntil && new Date(fresh.lockUntil).getTime() > Date.now()) ||
      (fresh.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)
    )
      throw new AuthError('credentials', 401);
    if (needsSecondFactor(fresh) && !validSecondFactorProof(payload, fresh, secondFactorProof))
      throw new AuthError('secondFactorRequired', 401);
    const now = new Date();
    const sid = randomUUID();
    const sessions = (fresh.sessions ?? []).filter(
      (entry) =>
        new Date(entry.expiresAt).getTime() > now.getTime() &&
        entry.id !== previous?.sid &&
        entry.id !== unused?.sid,
    );
    sessions.push({
      id: sid,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + seconds * 1000).toISOString(),
    });
    await payload.db.updateOne({
      collection: 'users',
      id: fresh.id,
      data: { sessions },
      req,
      returning: false,
    });
    const config = payload.collections.users?.config;
    if (!config) throw new AuthError('unavailable', 503);
    const { token, exp } = await jwtSign({
      fieldsToSign: {
        ...getFieldsToSign({ collectionConfig: config, user: fresh, email: fresh.email, sid }),
        remember,
        secondFactor: needsSecondFactor(fresh),
        ...(impersonation
          ? {
              impersonatedBy: impersonation.actorId,
              actorSid: impersonation.actorSid,
              actorVersion: impersonation.actorVersion,
            }
          : {}),
      },
      secret: payload.secret,
      tokenExpiration: seconds,
    });
    await auditAuth(payload, fresh.id, 'login', {}, req);
    return { cookie: tokenCookie(payload, token, seconds, remember), token, exp };
  });
  const { isEnabled } = await import('@/config/features');
  if (isEnabled('shop') && isEnabled('shopCheckout')) {
    const { readCartToken } = await import('@/modules/shop/token');
    const token = readCartToken(headers);
    if (token) {
      const { mergeGuestCart } = await import('@/modules/shop/cart');
      await mergeGuestCart(payload, user, token);
    }
  }
  return session;
}

export function listActiveSessions(user: User, headers: Headers, cookiePrefix = 'payload') {
  const token =
    headers.get('authorization')?.replace(/^(?:JWT|Bearer) /u, '') ??
    headers
      .get('cookie')
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${cookiePrefix}-token=`))
      ?.slice(cookiePrefix.length + 7);
  const claims = readSessionClaims(token);
  return (user.sessions ?? [])
    .filter((entry) => new Date(entry.expiresAt).getTime() > Date.now())
    .map((entry) => ({
      id: entry.id,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt,
      current: entry.id === claims?.sid,
    }));
}

export async function logoutOtherSessions(payload: Payload, user: User, headers: Headers) {
  const claims = readSessionClaims(extractJWT({ headers, payload }));
  if (!claims) throw new AuthError('credentials', 401);
  if (claims.impersonatedBy) throw new AuthError('forbidden', 403);
  const cookie = await lockAuthUser(payload, user.id, async (fresh, req, transaction) => {
    const remaining = (fresh.sessions ?? []).filter(
      (entry) => entry.id === claims.sid && new Date(entry.expiresAt).getTime() > Date.now(),
    );
    if (remaining.length !== 1) throw new AuthError('credentials', 401);
    await transaction.execute(
      sql`UPDATE users SET session_version = coalesce(session_version, 0) + 1 WHERE id = ${fresh.id}`,
    );
    await payload.db.updateOne({
      collection: 'users',
      id: fresh.id,
      data: { sessions: remaining },
      req,
      returning: false,
    });
    const updated = { ...fresh, sessionVersion: (fresh.sessionVersion ?? 0) + 1 };
    const config = payload.collections.users?.config;
    if (!config) throw new AuthError('unavailable', 503);
    const seconds = Math.max(1, claims.exp - Math.floor(Date.now() / 1000));
    const { token } = await jwtSign({
      fieldsToSign: {
        ...getFieldsToSign({
          collectionConfig: config,
          user: updated,
          email: updated.email,
          sid: claims.sid,
        }),
        remember: claims.remember ?? true,
        secondFactor: claims.secondFactor,
      },
      secret: payload.secret,
      tokenExpiration: seconds,
    });
    await auditAuth(payload, fresh.id, 'logoutOthers', {}, req);
    return tokenCookie(payload, token, seconds, claims.remember ?? true);
  });
  if (!cookie) throw new AuthError('unavailable', 503);
  return { cookie };
}

export async function logoutSession(payload: Payload, user: User, headers: Headers) {
  const claims = readSessionClaims(extractJWT({ headers, payload }));
  await lockAuthUser(payload, user.id, async (fresh, req) => {
    await payload.db.updateOne({
      collection: 'users',
      id: fresh.id,
      data: { sessions: (fresh.sessions ?? []).filter((entry) => entry.id !== claims?.sid) },
      req,
      returning: false,
    });
    await auditAuth(payload, fresh.id, 'logout', {}, req);
  });
  return { cookie: expiredSessionCookie(payload) };
}

export async function revokeAllSessions(payload: Payload, user: User) {
  await lockAuthUser(payload, user.id, async (fresh, req, transaction) => {
    await transaction.execute(
      sql`UPDATE users SET session_version = coalesce(session_version, 0) + 1 WHERE id = ${fresh.id}`,
    );
    await payload.db.updateOne({
      collection: 'users',
      id: fresh.id,
      data: { sessions: [] },
      req,
      returning: false,
    });
  });
  return { cookie: expiredSessionCookie(payload) };
}

export async function refreshSession(payload: Payload, user: User, headers: Headers) {
  const claims = readSessionClaims(extractJWT({ headers, payload }));
  if (!claims) throw new AuthError('credentials', 401);
  if (claims.impersonatedBy) throw new AuthError('forbidden', 403);
  return lockAuthUser(payload, user.id, async (fresh, req) => {
    const now = Date.now();
    const current = (fresh.sessions ?? []).find(
      (entry) => entry.id === claims.sid && new Date(entry.expiresAt).getTime() > now,
    );
    if (
      !current ||
      fresh.bannedAt ||
      fresh.deletedAt ||
      fresh.anonymizedAt ||
      claims.sessionVersion !== (fresh.sessionVersion ?? 0) ||
      (needsSecondFactor(fresh) && !claims.secondFactor)
    )
      throw new AuthError('credentials', 401);
    const remember =
      claims.remember ??
      new Date(current.expiresAt).getTime() - new Date(current.createdAt ?? 0).getTime() >
        ordinarySessionSeconds * 1000;
    const seconds = remember ? rememberedSessionSeconds : ordinarySessionSeconds;
    const sessions = (fresh.sessions ?? [])
      .filter((entry) => new Date(entry.expiresAt).getTime() > now)
      .map((entry) =>
        entry.id === claims.sid
          ? { ...entry, expiresAt: new Date(now + seconds * 1000).toISOString() }
          : entry,
      );
    await payload.db.updateOne({
      collection: 'users',
      id: fresh.id,
      data: { sessions },
      req,
      returning: false,
    });
    const config = payload.collections.users?.config;
    if (!config) throw new AuthError('unavailable', 503);
    const { token, exp } = await jwtSign({
      fieldsToSign: {
        ...getFieldsToSign({
          collectionConfig: config,
          user: fresh,
          email: fresh.email,
          sid: claims.sid,
        }),
        remember,
        secondFactor: claims.secondFactor,
      },
      secret: payload.secret,
      tokenExpiration: seconds,
    });
    return { cookie: tokenCookie(payload, token, seconds, remember), token, exp };
  });
}
