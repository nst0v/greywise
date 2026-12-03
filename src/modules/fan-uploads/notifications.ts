import { relationId } from '@/modules/public-content/sanitize';

import type { Payload } from 'payload';

export async function notifyFanUpload(
  payload: Payload,
  id: number,
  kind: 'approved' | 'rejected' | 'milestone',
) {
  const upload = await payload.findByID({
    collection: 'fanUploads',
    id,
    overrideAccess: true,
    depth: 0,
  });
  if (upload.deletedAt) return;
  if (kind !== 'milestone' && upload.status !== kind) return;
  const user = await payload.findByID({
    collection: 'users',
    id: relationId(upload.author) ?? 0,
    overrideAccess: true,
    depth: 0,
  });
  if (user.deletedAt || user.anonymizedAt || user.bannedAt) return;
  const thresholds =
    kind === 'milestone' ? [10, 50, 100].filter((n) => n <= (upload.likesCount ?? 0)) : [0];
  for (const threshold of thresholds) {
    const dedupeKey =
      kind === 'milestone'
        ? `fan-upload:${id}:${kind}:${threshold}`
        : `fan-upload:${id}:${kind}:${upload.updatedAt}`;
    const previous = await payload.count({
      collection: 'notifications',
      overrideAccess: true,
      where: { dedupeKey: { equals: dedupeKey } },
    });
    if (previous.totalDocs) continue;
    const pref = await payload.find({
      collection: 'notificationPrefs',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: {
        user: { equals: user.id },
        channel: { equals: 'inApp' },
        type: { equals: kind === 'milestone' ? 'reaction' : 'moderation' },
      },
    });
    if (pref.docs[0]?.enabled === false) continue;
    try {
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        depth: 0,
        data: {
          user: user.id,
          type: kind === 'milestone' ? 'reaction' : 'moderation',
          dedupeKey,
          groupKey: `fan-upload:${id}`,
          payload: {
            kind: `fanUpload.${kind}`,
            uploadId: id,
            reason: kind === 'rejected' ? upload.rejectedReason : null,
            milestone: threshold || null,
            locale: user.locale,
          },
        },
      });
    } catch (error) {
      const raced = await payload.count({
        collection: 'notifications',
        overrideAccess: true,
        where: { dedupeKey: { equals: dedupeKey } },
      });
      if (!raced.totalDocs) throw error;
    }
  }
}
