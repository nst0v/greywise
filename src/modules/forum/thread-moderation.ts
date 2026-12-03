import { sql } from '@payloadcms/db-postgres';

import { hasRole, isAdmin } from '@/access';
import { AuthError } from '@/modules/auth/errors';

import { authorizeForumThread } from './authorize';
import { forumBodyText, forumLexicalBody } from './markdown';
import { canModerateForum, canPinForum } from './policy';

import type { ForumActionInput, ForumActionResult } from './schemas';
import type { ForumWriteContext } from './transaction';
import type { Thread } from '@/payload-types';

const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;
export async function moderateThread(
  context: ForumWriteContext,
  data: ForumActionInput<'moderate'>,
): Promise<ForumActionResult> {
  const { payload, req, db, user } = context;
  if (!(data.action === 'pin' ? canPinForum(user) : canModerateForum(user)))
    throw new AuthError('forbidden', 403);
  req.context.forumModeration = true;
  await authorizeForumThread(payload, req, data.thread, data.locale);
  if (data.action === 'merge') {
    if (!data.target || data.target === data.thread) throw new AuthError('validation', 400);
    await authorizeForumThread(payload, req, data.target, data.locale);
    await db.execute(
      sql`SELECT id FROM threads WHERE id IN (${data.thread}, ${data.target}) ORDER BY id FOR UPDATE`,
    );
    const source = await authorizeForumThread(payload, req, data.thread, data.locale);
    const target = await authorizeForumThread(payload, req, data.target, data.locale);
    if (source.deletedAt || target.deletedAt || target.isLocked || source.linkedId)
      throw new AuthError('validation', 400);
    const sourceCategory = await payload.findByID({
      collection: 'forumCategories',
      id: relationId(source.category),
      req,
      overrideAccess: false,
      depth: 0,
    });
    const targetCategory = await payload.findByID({
      collection: 'forumCategories',
      id: relationId(target.category),
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (
      Boolean(sourceCategory.isVipOnly) !== Boolean(targetCategory.isVipOnly) ||
      Boolean(sourceCategory.isAdult) !== Boolean(targetCategory.isAdult) ||
      (sourceCategory.minLevel ?? 0) > (targetCategory.minLevel ?? 0)
    )
      throw new AuthError('forbidden', 403);
    return mergeThreads(context, source, target, data.locale);
  }
  await db.execute(sql`SELECT id FROM threads WHERE id=${data.thread} FOR UPDATE`);
  const thread = await authorizeForumThread(payload, req, data.thread, data.locale);
  if (thread.deletedAt) throw new AuthError('forbidden', 403);
  if (data.action === 'title' && !data.title) throw new AuthError('validation', 400);
  if (data.action === 'move') {
    if (!data.category) throw new AuthError('validation', 400);
    const previousCategory = await payload.findByID({
      collection: 'forumCategories',
      id: relationId(thread.category),
      req,
      overrideAccess: false,
      depth: 0,
    });
    const nextCategory = await payload.findByID({
      collection: 'forumCategories',
      id: data.category,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (
      (previousCategory.isVipOnly && !nextCategory.isVipOnly) ||
      (previousCategory.isAdult && !nextCategory.isAdult) ||
      (previousCategory.minLevel ?? 0) > (nextCategory.minLevel ?? 0)
    )
      throw new AuthError('forbidden', 403);
  }
  const update =
    data.action === 'title'
      ? { title: data.title }
      : data.action === 'move'
        ? { category: data.category }
        : data.action === 'lock'
          ? { isLocked: data.active ?? !thread.isLocked }
          : data.action === 'pin'
            ? { isPinned: data.active ?? !thread.isPinned }
            : {
                deletedAt: new Date().toISOString(),
                markdown: '',
                body: forumLexicalBody('…'),
                images: [],
              };
  await payload.update({
    collection: 'threads',
    id: thread.id,
    req,
    overrideAccess: false,
    depth: 0,
    data: update,
  });
  return { ok: true, id: thread.id };
}
async function mergeThreads(
  context: ForumWriteContext,
  source: Thread,
  target: Thread,
  locale: 'ru' | 'uk',
): Promise<ForumActionResult> {
  const { payload, req, db } = context;
  const moved = await db.execute(
    sql`WITH moved AS (UPDATE posts_forum SET thread_id=${target.id} WHERE thread_id=${source.id} RETURNING status, deleted_at) SELECT count(*)::integer AS count FROM moved WHERE status='visible' AND deleted_at IS NULL`,
  );
  const count = Number(moved.rows[0]?.count ?? 0);
  await db.execute(
    sql`UPDATE threads SET replies_count=coalesce(replies_count,0)+${count} WHERE id=${target.id}`,
  );
  await db.execute(sql`UPDATE threads SET replies_count=0 WHERE id=${source.id}`);
  const sourceCategory = relationId(source.category);
  const targetCategory = relationId(target.category);
  if (sourceCategory !== targetCategory && count) {
    await db.execute(
      sql`UPDATE forum_categories SET posts_count=coalesce(posts_count,0)-${count} WHERE id=${sourceCategory}`,
    );
    await db.execute(
      sql`UPDATE forum_categories SET posts_count=coalesce(posts_count,0)+${count} WHERE id=${targetCategory}`,
    );
  }
  await db.execute(
    sql`DELETE FROM reactions a USING reactions b WHERE a.target_collection='threads' AND b.target_collection='threads' AND a.target_id=${source.id} AND b.target_id=${target.id} AND a.user_id=b.user_id AND a.type=b.type`,
  );
  await db.execute(
    sql`UPDATE reactions SET target_id=${target.id} WHERE target_collection='threads' AND target_id=${source.id}`,
  );
  await db.execute(
    sql`UPDATE threads SET reactions_count=(SELECT count(*) FROM reactions WHERE target_collection='threads' AND target_id=${target.id}) WHERE id=${target.id}`,
  );
  await db.execute(sql`UPDATE threads SET reactions_count=0 WHERE id=${source.id}`);
  await db.execute(
    sql`DELETE FROM thread_subscriptions a USING thread_subscriptions b WHERE a.thread_id=${source.id} AND b.thread_id=${target.id} AND a.user_id=b.user_id`,
  );
  await db.execute(
    sql`UPDATE thread_subscriptions SET thread_id=${target.id} WHERE thread_id=${source.id}`,
  );
  await payload.create({
    collection: 'posts_forum',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      thread: target.id,
      author: relationId(source.author),
      depth: 0,
      body: source.body,
      markdown: forumBodyText(source.body, source.markdown),
      quote: source.title,
      images: source.images?.map(relationId) ?? [],
      status: 'visible',
      createdAt: source.createdAt,
    },
  });
  await payload.update({
    collection: 'threads',
    id: source.id,
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      deletedAt: new Date().toISOString(),
      markdown: '',
      body: forumLexicalBody('…'),
      images: [],
      isLocked: true,
    },
  });
  await payload.update({
    collection: 'threads',
    id: target.id,
    req,
    overrideAccess: false,
    depth: 0,
    data: { lastPostAt: new Date().toISOString() },
  });
  return { ok: true, id: target.id, url: `/${locale}/community/t/${target.id}-discussion` };
}
export async function moderateMember(
  context: ForumWriteContext,
  data: ForumActionInput<'warn'> | ForumActionInput<'mute'>,
  action: 'warn' | 'mute',
): Promise<ForumActionResult> {
  const { payload, req, user, db } = context;
  if (!canModerateForum(user) || data.user === user.id) throw new AuthError('forbidden', 403);
  req.context.forumModeration = true;
  const member = await payload.findByID({
    collection: 'users',
    id: data.user,
    req,
    overrideAccess: true,
    depth: 0,
  });
  if (!isAdmin(user) && hasRole(member, ['admin', 'moderator', 'artist']))
    throw new AuthError('forbidden', 403);
  if (action === 'mute') {
    if (!('minutes' in data)) throw new AuthError('validation', 400);
    await db.execute(sql`SELECT id FROM users WHERE id=${data.user} FOR UPDATE`);
    await payload.update({
      collection: 'users',
      id: data.user,
      req,
      overrideAccess: false,
      depth: 0,
      data: { mutedUntil: new Date(Date.now() + data.minutes * 60_000).toISOString() },
    });
  }
  await payload.create({
    collection: 'moderationActions',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      moderator: user.id,
      targetUser: data.user,
      action,
      reason: data.reason,
      ...('minutes' in data ? { durationMinutes: data.minutes } : {}),
    },
  });
  return { ok: true };
}
