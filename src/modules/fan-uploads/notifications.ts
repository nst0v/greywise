import { relationId } from '@/modules/public-content/sanitize';

import type { Payload } from 'payload';

export async function notifyFanUpload(
  payload: Payload,
  id: number,
  kind: 'approved' | 'rejected' | 'milestone' | 'editorPick',
) {
  const upload = await payload.findByID({
    collection: 'fanUploads',
    id,
    overrideAccess: true,
    depth: 0,
  });
  if (upload.deletedAt) return;
  if (kind === 'editorPick') {
    if (!upload.editorPick || upload.status !== 'approved' || upload.isAdult) return;
  } else if (kind !== 'milestone' && upload.status !== kind) return;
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
        : kind === 'editorPick'
          ? `fan-upload:${id}:editorPick`
          : `fan-upload:${id}:${kind}:${upload.updatedAt}`;
    const previous = await payload.count({
      collection: 'notifications',
      overrideAccess: true,
      where: { dedupeKey: { equals: dedupeKey } },
    });
    if (previous.totalDocs) continue;
    try {
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        depth: 0,
        data: {
          user: user.id,
          type: kind === 'milestone' ? 'reaction' : 'upload',
          dedupeKey,
          groupKey: `fan-upload:${id}`,
          payload: {
            kind: `fanUpload.${kind}`,
            uploadId: id,
            href: `/${user.locale}/fans/mine`,
            reason: kind === 'rejected' ? upload.rejectedReason : null,
            milestone: threshold || null,
            locale: user.locale,
            ...(kind === 'editorPick'
              ? {
                  href: `/${user.locale}/fans/videos/${id}`,
                  localized: {
                    ru: {
                      title: 'Твоя работа в подборке greywiese',
                      body: 'У неё появилась отметка «Выбор greywiese». Загляни в фан-клуб.',
                    },
                    uk: {
                      title: 'Твоя робота у добірці greywiese',
                      body: 'Зазирни до фан-клубу. Біля роботи є позначка «Вибір greywiese».',
                    },
                  },
                }
              : {}),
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
