import 'server-only';

import { z } from 'zod';

import { isStaff } from '@/access';
import { locales } from '@/i18n/config';
import { AuthError } from '@/modules/auth/errors';
import { requireUser } from '@/modules/auth/guards';
import { forumTransaction } from '@/modules/forum/transaction';

import { safetyIds } from './safety-policy';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export const safetyPreferenceSchema = z
  .object({
    id: z.number().int().positive(),
    active: z.boolean(),
    locale: z.enum(locales),
  })
  .strict();
export const rulesAcceptanceSchema = z
  .object({
    version: z.string().min(1).max(64),
    accepted: z.literal(true),
    locale: z.enum(locales),
  })
  .strict();
export { safetyIds, blocksUser, blockedAuthorConstraints } from './safety-policy';

export async function currentRules(payload: Payload, req: PayloadRequest) {
  const pages = await payload.find({
    collection: 'pages',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    locale: req.user?.locale ?? 'ru',
    fallbackLocale: false,
    where: { key: { equals: 'community-rules' }, status: { equals: 'published' } },
    select: { documentVersion: true },
  });
  const version = pages.docs[0]?.documentVersion;
  if (!version) throw new AuthError('unavailable', 503);
  return version;
}
export async function assertCommunityRules(payload: Payload, req: PayloadRequest, user: User) {
  if (isStaff(user)) return;
  if (!user.consentRulesAt || user.consentRulesVersion !== (await currentRules(payload, req)))
    throw new AuthError('rulesRequired', 409);
}
export async function safetyState(headers: Headers) {
  const { payload, req, user } = await requireUser(headers);
  const version = await currentRules(payload, req);
  return {
    id: user.id,
    blockedUsers: safetyIds(user.blockedUsers),
    mutedThreads: safetyIds(user.mutedThreads),
    rulesVersion: version,
    rulesAccepted: Boolean(user.consentRulesAt && user.consentRulesVersion === version),
  };
}
export async function acceptRules(headers: Headers, input: unknown) {
  const parsed = rulesAcceptanceSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user }) => {
    if (parsed.data.version !== (await currentRules(payload, req)))
      throw new AuthError('rulesRequired', 409);
    await payload.update({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { consentRulesAt: new Date().toISOString(), consentRulesVersion: parsed.data.version },
    });
    return { ok: true };
  });
}
export async function setSafetyPreference(
  headers: Headers,
  input: unknown,
  kind: 'block' | 'mute-thread',
) {
  const parsed = safetyPreferenceSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user }) => {
    const { id, active } = parsed.data;
    if (kind === 'block' && id === user.id) throw new AuthError('validation', 400);
    if (kind === 'mute-thread' && active)
      await payload.findByID({ collection: 'threads', id, req, overrideAccess: false, depth: 0 });
    else if (kind === 'block' && active) {
      // Only public identity is queried; private profiles remain reportable through existing content.
      const target = await payload.find({
        collection: 'users',
        overrideAccess: true,
        req,
        depth: 0,
        limit: 1,
        select: { nickname: true },
        where: { id: { equals: id } },
      });
      if (!target.docs.length) throw new AuthError('forbidden', 404);
    }
    const field = kind === 'block' ? 'blockedUsers' : 'mutedThreads';
    const ids = safetyIds(user[field]);
    const next = active ? [...new Set([...ids, id])] : ids.filter((value) => value !== id);
    if (next.length > 500) throw new AuthError('validation', 400);
    await payload.update({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { [field]: next },
    });
    return { ok: true, active };
  });
}
