import 'server-only';

import { randomBytes, randomUUID } from 'node:crypto';

import { z } from 'zod';

import { localeConfig, locales, type Locale } from '@/i18n/config';
import { getReadyRedis } from '@/lib/redis';

import { auditAuth } from './audit';
import { AuthError } from './errors';
import { canReactivate } from './hooks';
import { lockAuthUser } from './sessions';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export const providerIdentitySchema = z
  .object({
    provider: z.enum(['telegram', 'vk']),
    id: z.string().regex(/^\d{1,20}$/u),
    username: z.string().max(32).optional(),
    locale: z.enum(locales),
    linkUserId: z.number().int().positive().optional(),
  })
  .strict();
type ProviderIdentity = z.infer<typeof providerIdentitySchema>;

export async function resolveProviderIdentity(
  payload: Payload,
  identity: ProviderIdentity,
): Promise<User> {
  const input = providerIdentitySchema.parse(identity);
  const field = input.provider === 'telegram' ? 'telegramId' : 'vkId';
  const linked = await payload.find({
    collection: 'users',
    where: { [field]: { equals: input.id } },
    overrideAccess: true,
    limit: 1,
    depth: 0,
  });
  const existing = linked.docs[0];
  if (input.linkUserId) {
    if (existing && existing.id !== input.linkUserId) throw new AuthError('providerConflict', 409);
    return lockAuthUser(payload, input.linkUserId, async (user, req) => {
      if (user.bannedAt || user.deletedAt || user.anonymizedAt)
        throw new AuthError('forbidden', 403);
      if (user[field] && user[field] !== input.id) throw new AuthError('providerConflict', 409);
      const updated = await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        req,
        data: {
          [field]: input.id,
          ...(input.provider === 'telegram' ? { telegramUsername: input.username ?? null } : {}),
        },
        depth: 0,
      });
      await auditAuth(payload, updated.id, 'providerLinked', { provider: input.provider }, req);
      return updated;
    });
  }
  if (existing) {
    if (!canReactivate(existing)) throw new AuthError('credentials', 401);
    if (!existing.deletedAt) return existing;
    const reactivated = await payload.update({
      collection: 'users',
      id: existing.id,
      overrideAccess: true,
      data: { deletedAt: null },
      depth: 0,
    });
    await auditAuth(payload, existing.id, 'reactivated');
    return reactivated;
  }
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipPasswordBreachCheck: true },
    data: {
      nickname: `fan_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
      email: `${input.provider}.${input.id}@identity.invalid`,
      password: randomBytes(48).toString('base64url'),
      emailLoginEnabled: false,
      _verified: true,
      [field]: input.id,
      ...(input.provider === 'telegram' ? { telegramUsername: input.username ?? null } : {}),
      locale: input.locale,
      currency: localeConfig[input.locale].currency,
      roles: ['fan'],
      timezone: 'UTC',
    },
    depth: 0,
  });
  await auditAuth(payload, user.id, 'providerRegistered', { provider: input.provider });
  return user;
}

export async function issueTelegramTicket(identity: Omit<ProviderIdentity, 'provider'>) {
  const redis = await getReadyRedis();
  const ticket = randomBytes(32).toString('hex');
  await redis.set(
    `auth:telegram:ticket:${ticket}`,
    JSON.stringify({ ...identity, provider: 'telegram' }),
    'EX',
    60,
  );
  return ticket;
}

export async function redeemTelegramTicket(payload: Payload, ticket: string) {
  const redis = await getReadyRedis();
  const raw = await redis.getdel(`auth:telegram:ticket:${ticket}`);
  if (!raw) return null;
  const identity = providerIdentitySchema.safeParse(JSON.parse(raw));
  if (!identity.success) return null;
  return resolveProviderIdentity(payload, identity.data);
}

export function providerNext(locale: Locale, user: User, link = false) {
  return `/${locale}/${link ? 'account' : user.onboardingCompletedAt ? '' : 'onboarding'}`;
}
