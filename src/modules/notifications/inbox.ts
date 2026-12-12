import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { env } from '@/lib/env';
import { blocksUser, safetyIds } from '@/modules/account/safety-policy';

import { renderNotificationMessage } from './render-message';
import { referenceSchema } from './resolve';

import type { Notification, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const cursorSchema = z.coerce.number().int().positive().optional();
const groupRowSchema = z.object({
  key: z.string(),
  id: z.coerce.number(),
  count: z.coerce.number(),
  unread: z.coerce.number(),
});

export async function getNotificationInbox(payload: Payload, user: User, cursor?: unknown) {
  const before = cursorSchema.parse(cursor);
  // Group first, then paginate groups: a busy thread never occupies the whole inbox.
  const rows = await payload.db.drizzle.execute(sql`
    SELECT coalesce(group_key,'notification:'||id::text) AS key, max(id)::int AS id,
      count(*)::int AS count, count(*) FILTER(WHERE read_at IS NULL)::int AS unread
    FROM notifications WHERE user_id=${user.id} AND in_app_visible IS NOT FALSE
    GROUP BY coalesce(group_key,'notification:'||id::text)
    ${before ? sql`HAVING max(id)<${before}` : sql``}
    ORDER BY max(id) DESC LIMIT 21`);
  const groups = z.array(groupRowSchema).parse(rows.rows);
  const ids = groups.slice(0, 20).map((row) => row.id);
  const req = await createLocalReq({ user }, payload);
  const [documents, unread] = await Promise.all([
    ids.length
      ? payload.find({
          collection: 'notifications',
          req,
          overrideAccess: false,
          depth: 0,
          limit: 20,
          where: { id: { in: ids } },
        })
      : Promise.resolve({ docs: [] }),
    payload.count({
      collection: 'notifications',
      req,
      overrideAccess: false,
      where: {
        user: { equals: user.id },
        readAt: { exists: false },
        inAppVisible: { not_equals: false },
      },
    }),
  ]);
  const visibleIds = await readableNotifications(payload, req, user, documents.docs);
  const visibleGroups = groups.slice(0, 20).flatMap((group) => {
    const notification = documents.docs.find((row) => row.id === group.id);
    if (!notification || !visibleIds.has(notification.id)) return [];
    return [
      {
        ...group,
        createdAt: notification.createdAt,
        ...renderNotificationMessage(
          user.locale,
          notification.type,
          notification.payload,
          env.NEXT_PUBLIC_SITE_URL,
        ),
      },
    ];
  });
  return {
    ok: true,
    unread: unread.totalDocs,
    groups: visibleGroups,
    nextCursor: groups.length > 20 ? (groups[19]?.id ?? null) : null,
  };
}

export async function markNotificationsRead(payload: Payload, user: User) {
  // Owner ID is never accepted from the request body.
  await payload.db.drizzle.execute(sql`UPDATE notifications SET read_at=now(),updated_at=now()
    WHERE user_id=${user.id} AND read_at IS NULL`);
  return { ok: true } as const;
}

type Source = NonNullable<z.infer<typeof referenceSchema>['source']>;
async function readableNotifications(
  payload: Payload,
  req: PayloadRequest,
  user: User,
  documents: Notification[],
) {
  const candidates = documents.flatMap((notice) => {
    const parsed = referenceSchema.safeParse(notice.payload ?? {});
    if (!parsed.success) return [];
    const refs = parsed.data;
    if (
      (refs.actorId && blocksUser(user, refs.actorId)) ||
      (refs.threadId && safetyIds(user.mutedThreads).includes(refs.threadId))
    )
      return [];
    const sources: Source[] = [
      ...(refs.source ? [refs.source] : []),
      ...(refs.threadId ? [{ collection: 'threads' as const, id: refs.threadId }] : []),
      ...(refs.uploadId ? [{ collection: 'fanUploads' as const, id: refs.uploadId }] : []),
      ...(refs.contestId ? [{ collection: 'contests' as const, id: refs.contestId }] : []),
      ...(refs.awardId ? [{ collection: 'userBadges' as const, id: refs.awardId }] : []),
      ...(refs.postId ? [{ collection: 'posts_forum' as const, id: refs.postId }] : []),
    ];
    return [{ id: notice.id, sources, question: refs.questionId }];
  });
  const byCollection = new Map<Source['collection'], Set<number>>();
  for (const candidate of candidates)
    for (const source of candidate.sources) {
      const ids = byCollection.get(source.collection) ?? new Set<number>();
      ids.add(source.id);
      byCollection.set(source.collection, ids);
    }
  const questions = candidates.flatMap((candidate) =>
    candidate.question ? [candidate.question] : [],
  );
  const answerIds = questions.length
    ? await (
        await import('@/modules/questions/notifications')
      ).visibleAnswerNotices(payload, user, questions)
    : new Set<number>();
  const visible = new Set<string>();
  await Promise.all(
    [...byCollection].map(async ([collection, ids]) => {
      const result = await payload.find({
        collection,
        req,
        overrideAccess: false,
        locale: user.locale,
        fallbackLocale: false,
        depth: 0,
        limit: ids.size,
        where: { id: { in: [...ids] } },
        select: {
          createdAt: true,
          ...(['threads', 'posts_forum', 'fanUploads'].includes(collection)
            ? { deletedAt: true }
            : {}),
          ...(collection === 'userBadges' ? { revokedAt: true } : {}),
        },
      });
      for (const row of result.docs) {
        if (('deletedAt' in row && row.deletedAt) || ('revokedAt' in row && row.revokedAt))
          continue;
        visible.add(`${collection}:${row.id}`);
      }
    }),
  );
  return new Set(
    candidates
      .filter(
        (candidate) =>
          (!candidate.question || answerIds.has(candidate.question)) &&
          candidate.sources.every((source) => visible.has(`${source.collection}:${source.id}`)),
      )
      .map((candidate) => candidate.id),
  );
}
