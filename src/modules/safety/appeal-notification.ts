import 'server-only';

import { z } from 'zod';

import { portal } from '@/config/portal';
import { env } from '@/lib/env';
import { paymentTransaction, relationId } from '@/modules/payments/transaction';

import { signAppealToken } from './appeal-token';

import type { Notification, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const appealData = z.object({
  kind: z.literal('appealLink'),
  actionId: z.number().int().positive(),
});
const appealActions = ['warn', 'mute', 'ban', 'shadowBan', 'hide', 'delete', 'revokeTrust'];
const copy = {
  ru: {
    subject: 'Решение модератора и как его обжаловать',
    body: 'Вы можете попросить другого модератора пересмотреть решение. Ссылка открывает только форму обращения, даже если аккаунт заблокирован.',
    action: 'Попросить пересмотр',
  },
  uk: {
    subject: 'Як оскаржити рішення модератора',
    body: 'Якщо ви не згодні з рішенням, звернення розгляне інший модератор. За посиланням можна надіслати звернення навіть із заблокованим обліковим записом.',
    action: 'Подати звернення',
  },
};

export function isAppealNotification(notification: Notification) {
  return notification.type === 'moderation' && appealData.safeParse(notification.payload).success;
}

export async function resolveAppealNotification(
  payload: Payload,
  req: PayloadRequest,
  user: User,
  notification: Notification,
  now: Date,
) {
  const data = appealData.safeParse(notification.payload);
  if (!isAppealNotification(notification) || !data.success || user.deletedAt || user.anonymizedAt)
    return null;
  const actions = await payload.find({
    collection: 'moderationActions',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { equals: data.data.actionId } },
    select: { targetUser: true, reason: true, action: true },
  });
  const action = actions.docs[0];
  if (
    !action?.targetUser ||
    relationId(action.targetUser) !== user.id ||
    !appealActions.includes(action.action)
  )
    return null;
  const token = signAppealToken(
    action.id,
    user.id,
    env.PAYLOAD_SECRET,
    portal.legal.appealLinkHours,
    now.getTime(),
  );
  const url = new URL(`/${user.locale}/account/safety/appeal`, env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('token', token);
  return {
    ...copy[user.locale],
    locale: user.locale,
    body: `${copy[user.locale].body}\n\n${action.reason}`,
    href: url.toString(),
  };
}

export async function queueAppealNotification(payload: Payload, actionId: number) {
  const actions = await payload.find({
    collection: 'moderationActions',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { equals: actionId } },
  });
  const action = actions.docs[0];
  if (!action?.targetUser || !appealActions.includes(action.action)) return null;
  const userId = relationId(action.targetUser);
  return paymentTransaction(payload, userId, async (req) => {
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (user.deletedAt || user.anonymizedAt) return null;
    const dedupeKey = `safety:appeal:${actionId}`;
    const previous = await payload.find({
      collection: 'notifications',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { dedupeKey: { equals: dedupeKey } },
    });
    if (previous.docs[0]) return previous.docs[0].id;
    const notification = await payload.create({
      collection: 'notifications',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        user: userId,
        type: 'moderation',
        dedupeKey,
        groupKey: dedupeKey,
        inAppVisible: false,
        payload: {
          kind: 'appealLink',
          actionId,
          channels: [
            user.email && user._verified && !user.email.endsWith('.invalid') ? 'email' : 'telegram',
          ],
        },
      },
    });
    return notification.id;
  });
}
