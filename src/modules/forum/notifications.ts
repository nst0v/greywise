import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { blocksUser, safetyIds } from '@/modules/account/safety-policy';

import type { PostsForum, Thread, User } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

type Kind = 'reply' | 'mention' | 'reaction' | 'release' | 'threadActivity';
const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;
export const mentionedNicknames = (text: string) => [
  ...new Set(
    [...text.matchAll(/(?:^|[^\w])@([a-z0-9_]{3,30})\b/giu)]
      .map((match) => match[1]?.toLowerCase())
      .filter((value): value is string => Boolean(value)),
  ),
];

export async function notifyForum(
  payload: Payload,
  collection: 'threads' | 'posts_forum' | 'reactions',
  recordId: number,
) {
  const records = await payload.find({
    collection,
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { id: { equals: recordId } },
  });
  const record = records.docs[0];
  if (!record) return;
  let thread: Thread;
  let post: PostsForum | undefined;
  let actor: number;
  const recipients = new Map<number, Set<Kind>>();
  const add = (userId: number, kind: Kind) => {
    if (userId !== actor)
      recipients.set(userId, new Set([...(recipients.get(userId) ?? []), kind]));
  };
  let milestone: number | undefined;
  let reactionTarget: { collection: 'threads' | 'posts_forum'; id: number } | undefined;
  if (collection === 'reactions' && 'targetCollection' in record) {
    if (record.targetCollection !== 'threads' && record.targetCollection !== 'posts_forum') return;
    reactionTarget = { collection: record.targetCollection, id: record.targetId };
    const targets = await payload.find({
      collection: reactionTarget.collection,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { id: { equals: reactionTarget.id } },
    });
    const target = targets.docs[0];
    if (!target || target.deletedAt || ('status' in target && target.status !== 'visible')) return;
    actor = relationId(record.user);
    milestone = target.reactionsCount ?? 0;
    if (milestone < 10) return;
    add(relationId(target.author), 'reaction');
    thread =
      'thread' in target
        ? await payload.findByID({
            collection: 'threads',
            id: relationId(target.thread),
            overrideAccess: true,
            depth: 0,
          })
        : target;
  } else {
    if (!('author' in record) || record.deletedAt) return;
    actor = relationId(record.author);
    if (collection === 'posts_forum' && 'thread' in record) {
      post = record;
      if (post.status !== 'visible') return;
      thread = await payload.findByID({
        collection: 'threads',
        id: relationId(post.thread),
        overrideAccess: true,
        depth: 0,
      });
      add(relationId(thread.author), 'reply');
      if (post.parent) {
        const parent = await payload.findByID({
          collection: 'posts_forum',
          id: relationId(post.parent),
          overrideAccess: true,
          depth: 0,
        });
        add(relationId(parent.author), 'reply');
      }
      let page = 1;
      while (true) {
        const followed = await payload.find({
          collection: 'threadSubscriptions',
          overrideAccess: true,
          depth: 0,
          page,
          limit: 100,
          where: { thread: { equals: thread.id } },
        });
        for (const follower of followed.docs) {
          const userId = relationId(follower.user);
          if (!recipients.has(userId)) add(userId, 'threadActivity');
        }
        if (!followed.hasNextPage) break;
        page++;
      }
    } else if ('title' in record) thread = record;
    else return;
    const names = mentionedNicknames(record.markdown ?? '');
    if (names.length) {
      const users = await payload.find({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        limit: names.length,
        where: { nickname: { in: names } },
        select: { nickname: true },
      });
      for (const user of users.docs) add(user.id, 'mention');
    }
    const author = await payload.findByID({
      collection: 'users',
      id: actor,
      overrideAccess: true,
      depth: 0,
    });
    if (author.roles.includes('artist')) {
      let page = 1;
      while (true) {
        const users = await payload.find({
          collection: 'users',
          overrideAccess: true,
          depth: 0,
          page,
          limit: 100,
          where: { bannedAt: { exists: false }, deletedAt: { exists: false } },
          select: { nickname: true },
        });
        for (const user of users.docs) add(user.id, 'release');
        if (!users.hasNextPage) break;
        page++;
      }
    }
  }
  if (thread.deletedAt || thread.linkedPublished === false) return;
  for (const [userId, kinds] of recipients) {
    const user = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      depth: 0,
    });
    if (
      user.bannedAt ||
      user.deletedAt ||
      user.anonymizedAt ||
      blocksUser(user, actor) ||
      safetyIds(user.mutedThreads).includes(thread.id)
    )
      continue;
    const viewerReq = await createLocalReq({ user }, payload);
    const visible = await payload.find({
      collection: 'threads',
      req: viewerReq,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { id: { equals: thread.id } },
      select: { title: true },
    });
    if (!visible.totalDocs) continue;
    for (const kind of kinds) {
      const thresholds =
        kind === 'reaction' ? [10, 50, 100].filter((value) => value <= (milestone ?? 0)) : [0];
      for (const threshold of thresholds)
        await storeNotification(payload, user, kind, {
          dedupeKey:
            kind === 'reaction'
              ? `forum:reaction:${reactionTarget?.collection}:${reactionTarget?.id}:${threshold}:${userId}`
              : `forum:${collection}:${recordId}:${kind}:${userId}`,
          thread: thread.id,
          post: post?.id,
          actor,
          threshold,
          source: reactionTarget,
        });
    }
  }
}
async function storeNotification(
  payload: Payload,
  user: User,
  kind: Kind,
  data: {
    dedupeKey: string;
    thread: number;
    post?: number;
    actor: number;
    threshold: number;
    source?: { collection: 'threads' | 'posts_forum'; id: number };
  },
) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Forum notifications require a transaction.');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Forum notification transaction unavailable.');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR UPDATE`);
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${data.dedupeKey}))`);
    const req = await createLocalReq({ req: { transactionID } }, payload);
    const recipient = await payload.findByID({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (
      recipient.bannedAt ||
      recipient.deletedAt ||
      recipient.anonymizedAt ||
      blocksUser(recipient, data.actor) ||
      safetyIds(recipient.mutedThreads).includes(data.thread)
    ) {
      await payload.db.commitTransaction(transactionID);
      return;
    }
    const previous = await payload.find({
      collection: 'notifications',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { dedupeKey: { equals: data.dedupeKey } },
    });
    if (!previous.totalDocs) {
      await payload.create({
        collection: 'notifications',
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          user: user.id,
          type: kind,
          groupKey: `forum:${data.thread}`,
          dedupeKey: data.dedupeKey,
          payload: {
            kind: kind === 'release' ? 'artistPosted' : kind,
            threadId: data.thread,
            ...(data.source ? { source: data.source } : {}),
            href: `/${recipient.locale}/community/t/${data.thread}-discussion`,
            postId: data.post ?? null,
            actorId: data.actor,
            milestone: data.threshold || null,
            locale: recipient.locale,
          },
        },
      });
      if (kind === 'mention' && data.post) {
        const mention = await payload.find({
          collection: 'mentions',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { post: { equals: data.post }, mentionedUser: { equals: user.id } },
        });
        if (!mention.totalDocs)
          await payload.create({
            collection: 'mentions',
            req,
            overrideAccess: true,
            depth: 0,
            data: { post: data.post, mentionedUser: user.id },
          });
      }
    }
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
