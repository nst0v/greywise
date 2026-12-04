import 'server-only';

import { safetyCopy } from './copy';

import type { Payload, PayloadRequest } from 'payload';

export async function notifySafety(
  payload: Payload,
  req: PayloadRequest,
  userId: number,
  key: string,
  message: string,
  locale?: 'ru' | 'uk',
) {
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    req,
    overrideAccess: true,
    depth: 0,
    select: { locale: true, deletedAt: true, anonymizedAt: true },
  });
  if (user.deletedAt || user.anonymizedAt) return;
  const existing = await payload.find({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { dedupeKey: { equals: key } },
  });
  if (existing.totalDocs) return;
  await payload.create({
    collection: 'notifications',
    req,
    overrideAccess: true,
    depth: 0,
    data: {
      user: userId,
      type: 'moderation',
      dedupeKey: key,
      payload: {
        kind: 'moderationResolution',
        message,
        locale: locale ?? user.locale,
        url: `/${locale ?? user.locale}/account/safety`,
      },
    },
  });
}
export { safetyCopy };
