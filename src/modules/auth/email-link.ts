import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getReadyRedis } from '@/lib/redis';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor } from '@/modules/admin-safety/second-factor';

import { auditAuth } from './audit';
import { renderAuthEmail } from './email';
import { AuthError } from './errors';
import { requireUser } from './guards';
import { assertSafePassword } from './password';
import { issueSession, lockAuthUser } from './sessions';

import type { Locale } from '@/i18n/config';
import type { Payload } from 'payload';

const linkedEmail = z.object({
  userId: z.number().int().positive(),
  email: z.email(),
  version: z.number().int().nonnegative(),
});
const emailLinkKey = (token: string) =>
  `auth:email-link:${createHash('sha256').update(token).digest('hex')}`;

export async function connectEmail(
  input: { locale: Locale; email: string; password: string },
  headers: Headers,
) {
  const { payload, user } = await requireUser(headers);
  if (user.emailLoginEnabled !== false) throw new AuthError('providerConflict', 409);
  await assertSafePassword(input.password);
  const existing = await payload.find({
    collection: 'users',
    where: { email: { equals: input.email } },
    overrideAccess: true,
    limit: 1,
    depth: 0,
  });
  if (existing.docs.length) throw new AuthError('providerConflict', 409);
  const updated = await lockAuthUser(payload, user.id, async (current, req) => {
    if (
      current.emailLoginEnabled ||
      current.bannedAt ||
      current.deletedAt ||
      current.anonymizedAt ||
      (current.sessionVersion ?? 0) !== (user.sessionVersion ?? 0)
    )
      throw new AuthError('expired');
    req.context.authInternal = true;
    req.context.skipPasswordBreachCheck = true;
    await payload.update({
      collection: 'users',
      id: current.id,
      user: current,
      req,
      overrideAccess: false,
      data: { password: input.password },
      depth: 0,
    });
    return payload.findByID({
      collection: 'users',
      id: current.id,
      overrideAccess: true,
      req,
      depth: 0,
    });
  });
  const token = `email-link.${randomBytes(32).toString('hex')}`;
  const redis = await getReadyRedis();
  await redis.set(
    emailLinkKey(token),
    JSON.stringify({ userId: user.id, email: input.email, version: updated.sessionVersion ?? 0 }),
    'EX',
    3600,
  );
  const url = new URL(`/${input.locale}/auth/verify`, env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('token', token);
  const email = await renderAuthEmail(input.locale, 'verify', url.toString());
  await payload.sendEmail({ to: input.email, ...email });
  await auditAuth(payload, user.id, 'emailLinkRequested');
  if (needsSecondFactor(updated)) return beginSecondFactor(payload, updated, false);
  const session = await issueSession(payload, updated, false, headers);
  return { body: { ok: true, sent: true }, cookie: session.cookie };
}

export async function verifyLinkedEmail(payload: Payload, token: string) {
  if (!/^email-link\.[a-f0-9]{64}$/u.test(token)) throw new AuthError('expired');
  const redis = await getReadyRedis();
  const raw = await redis.getdel(emailLinkKey(token));
  if (!raw) throw new AuthError('expired');
  const link = linkedEmail.parse(JSON.parse(raw));
  await lockAuthUser(payload, link.userId, async (user, req) => {
    if (
      user.emailLoginEnabled ||
      user.bannedAt ||
      user.deletedAt ||
      user.anonymizedAt ||
      (user.sessionVersion ?? 0) !== link.version
    )
      throw new AuthError('expired');
    req.context.authInternal = true;
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      req,
      data: { email: link.email, emailLoginEnabled: true, _verified: true },
      depth: 0,
    });
    await auditAuth(payload, user.id, 'emailLinked', {}, req);
  });
}
