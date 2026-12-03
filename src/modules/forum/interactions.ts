import { sql } from '@payloadcms/db-postgres';

import { AuthError } from '@/modules/auth/errors';

import { authorizeForumThread } from './authorize';

import type { ForumActionInput, ForumActionResult } from './schemas';
import type { ForumWriteContext } from './transaction';
import type { Locale } from '@/i18n/config';

export async function authorizeForumTarget(
  context: ForumWriteContext,
  collection: 'threads' | 'posts_forum',
  id: number,
  locale: Locale,
) {
  const { payload, req } = context;
  if (collection === 'threads') return authorizeForumThread(payload, req, id, locale);
  const post = await payload.findByID({ collection, id, req, overrideAccess: false, depth: 0 });
  await authorizeForumThread(
    payload,
    req,
    typeof post.thread === 'number' ? post.thread : post.thread.id,
    locale,
  );
  if (post.deletedAt || post.status !== 'visible') throw new AuthError('forbidden', 403);
  return post;
}
export async function react(
  context: ForumWriteContext,
  data: ForumActionInput<'reaction'>,
): Promise<ForumActionResult> {
  const { payload, req, user, db } = context;
  const doc = await authorizeForumTarget(context, data.collection, data.id, data.locale);
  if (doc.deletedAt) throw new AuthError('forbidden', 403);
  await db.execute(
    sql`SELECT id FROM ${sql.identifier(data.collection)} WHERE id=${data.id} FOR UPDATE`,
  );
  const existing = (
    await payload.find({
      collection: 'reactions',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: {
        and: [
          { user: { equals: user.id } },
          { targetCollection: { equals: data.collection } },
          { targetId: { equals: data.id } },
          { type: { equals: data.type } },
        ],
      },
    })
  ).docs[0];
  if (data.active && !existing)
    await payload.create({
      collection: 'reactions',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        user: user.id,
        targetCollection: data.collection,
        targetId: data.id,
        type: data.type,
      },
    });
  else if (!data.active && existing)
    await payload.delete({ collection: 'reactions', id: existing.id, req, overrideAccess: false });
  const current = await payload.findByID({
    collection: data.collection,
    id: data.id,
    req,
    overrideAccess: false,
    depth: 0,
    select: { reactionsCount: true },
  });
  return { ok: true, active: data.active, count: current.reactionsCount ?? 0 };
}
export async function follow(
  context: ForumWriteContext,
  data: ForumActionInput<'follow'>,
): Promise<ForumActionResult> {
  const { payload, req, user } = context;
  await authorizeForumThread(payload, req, data.thread, data.locale);
  const existing = (
    await payload.find({
      collection: 'threadSubscriptions',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { and: [{ thread: { equals: data.thread } }, { user: { equals: user.id } }] },
    })
  ).docs[0];
  if (data.active && !existing)
    await payload.create({
      collection: 'threadSubscriptions',
      req,
      overrideAccess: false,
      depth: 0,
      data: { thread: data.thread, user: user.id },
    });
  else if (!data.active && existing)
    await payload.delete({
      collection: 'threadSubscriptions',
      id: existing.id,
      req,
      overrideAccess: false,
    });
  return { ok: true, active: data.active };
}
export async function report(
  context: ForumWriteContext,
  data: ForumActionInput<'report'>,
): Promise<ForumActionResult> {
  const { payload, req, user } = context;
  await authorizeForumTarget(context, data.collection, data.id, data.locale);
  const previous = await payload.find({
    collection: 'reports',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    where: {
      and: [
        { reporter: { equals: user.id } },
        { targetCollection: { equals: data.collection } },
        { targetId: { equals: data.id } },
        { status: { in: ['pending', 'reviewing'] } },
      ],
    },
  });
  if (!previous.docs.length)
    await payload.create({
      collection: 'reports',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        reporter: user.id,
        targetCollection: data.collection,
        targetId: data.id,
        reason: data.reason,
        details: data.details,
        status: 'pending',
        priority: 'normal',
      },
    });
  return { ok: true };
}
