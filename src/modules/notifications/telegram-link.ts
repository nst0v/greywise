import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';
import { lockAuthUser } from '@/modules/auth/sessions';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export const activeTelegramUser = (user: User) =>
  !user.bannedAt && !user.deletedAt && !user.anonymizedAt;
const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;

export async function createTelegramNotificationLink(payload: Payload, user: User) {
  if (!env.TELEGRAM_BOT_USERNAME || !env.TELEGRAM_BOT_TOKEN)
    throw new AuthError('unavailable', 503);
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  await lockAuthUser(payload, user.id, async (fresh, req) => {
    if (!activeTelegramUser(fresh)) throw new AuthError('forbidden', 403);
    const previous = await payload.find({
      collection: 'telegramLinks',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { user: { equals: user.id } },
    });
    const data = { tokenHash: digest(token), tokenExpiresAt: expiresAt };
    const existing = previous.docs[0];
    if (existing)
      await payload.update({
        collection: 'telegramLinks',
        id: existing.id,
        req,
        overrideAccess: true,
        depth: 0,
        data,
      });
    else
      await payload.create({
        collection: 'telegramLinks',
        req,
        overrideAccess: true,
        depth: 0,
        data: { user: user.id, chatId: `pending:${user.id}`, enabled: false, ...data },
      });
  });
  return { url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=n_${token}`, expiresAt };
}

export async function consumeLink(payload: Payload, token: string, chatId: string) {
  const pending = await payload.find({
    collection: 'telegramLinks',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { tokenHash: { equals: digest(token) } },
  });
  const link = pending.docs[0];
  if (!link) return { ok: false, reason: 'expired' } as const;
  return lockAuthUser(payload, relationId(link.user), async (user, req, db) => {
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`telegram-chat:${chatId}`}))`);
    const current = await payload.findByID({
      collection: 'telegramLinks',
      id: link.id,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (
      !activeTelegramUser(user) ||
      current.tokenHash !== digest(token) ||
      !current.tokenExpiresAt ||
      Date.parse(current.tokenExpiresAt) <= Date.now()
    )
      return { ok: false, reason: 'expired' } as const;
    const otherLink = await payload.find({
      collection: 'telegramLinks',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { chatId: { equals: chatId }, user: { not_equals: user.id } },
    });
    const otherIdentity = await payload.find({
      collection: 'users',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { telegramId: { equals: chatId }, id: { not_equals: user.id } },
    });
    if (
      otherLink.totalDocs ||
      otherIdentity.totalDocs ||
      (user.telegramId && user.telegramId !== chatId)
    )
      return { ok: false, reason: 'conflict' } as const;
    await payload.update({
      collection: 'telegramLinks',
      id: current.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        chatId,
        enabled: true,
        linkedAt: new Date().toISOString(),
        tokenHash: null,
        tokenExpiresAt: null,
      },
    });
    if (!user.telegramId)
      await payload.update({
        collection: 'users',
        id: user.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: { telegramId: chatId },
      });
    return { ok: true, user } as const;
  });
}

export async function linkedUser(payload: Payload, chatId: string) {
  const links = await payload.find({
    collection: 'telegramLinks',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { chatId: { equals: chatId }, linkedAt: { exists: true } },
  });
  const link = links.docs[0];
  if (!link) return undefined;
  const user = await payload.findByID({
    collection: 'users',
    id: relationId(link.user),
    overrideAccess: true,
    depth: 0,
  });
  return activeTelegramUser(user) ? user : undefined;
}
