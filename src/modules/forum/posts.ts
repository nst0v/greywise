import { sql } from '@payloadcms/db-postgres';

import { assertCommunityRules } from '@/modules/account/safety';
import { AuthError } from '@/modules/auth/errors';

import { authorizeForumThread } from './authorize';
import { forumBodyText, forumLexicalBody, renderForumMarkdown } from './markdown';
import { ModerationPipeline } from './moderation';
import { canDeleteForumPost, canEditForumPost, canPostOfficially, canWriteForum } from './policy';
import { checkForumPostRate } from './rate-limit';

import type { ForumActionInput, ForumActionResult } from './schemas';
import type { ForumWriteContext } from './transaction';
import type { Locale } from '@/i18n/config';
import type { PostsForum, Thread } from '@/payload-types';

const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;
export async function assertForumImages(context: ForumWriteContext, images: number[]) {
  if (!images.length) return;
  const { payload, req, user } = context;
  const files = await payload.find({
    collection: 'privateMedia',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 4,
    where: { and: [{ id: { in: images } }, { owner: { equals: user.id } }] },
    select: { mimeType: true },
  });
  if (
    files.docs.length !== images.length ||
    files.docs.some(
      (file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimeType ?? ''),
    )
  )
    throw new AuthError('validation', 400);
}
async function assertPostAllowed(context: ForumWriteContext, body: string) {
  if (!canWriteForum(context.user)) throw new AuthError('forbidden', 403);
  await assertCommunityRules(context.payload, context.req, context.user);
  renderForumMarkdown(body);
  await checkForumPostRate(context.user);
}
export async function createThread(
  context: ForumWriteContext,
  data: ForumActionInput<'createThread'>,
): Promise<ForumActionResult> {
  const { payload, req, user } = context;
  await payload.findByID({
    collection: 'forumCategories',
    id: data.category,
    locale: data.locale,
    req,
    overrideAccess: false,
    depth: 0,
  });
  await assertForumImages(context, data.images);
  const body = `${data.title}\n${data.body}`;
  await assertPostAllowed(context, body);
  const moderation = await ModerationPipeline.check(
    { body, language: data.language, author: user, images: data.images },
    context,
  );
  req.context.moderationChecked = true;
  const thread = await payload.create({
    collection: 'threads',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      category: data.category,
      author: user.id,
      title: data.title,
      body: forumLexicalBody(data.body),
      markdown: data.body,
      language: data.language,
      images: data.images,
      isOfficial: canPostOfficially(user),
      ...moderation,
    },
  });
  return { ok: true, id: thread.id, url: `/${data.locale}/community/t/${thread.id}-discussion` };
}
export function replyPlacement(
  parent: Pick<PostsForum, 'id' | 'depth' | 'parent' | 'markdown' | 'body'>,
): { parent?: number; depth: number; quote?: string; quotedPost?: number } {
  if (parent.depth < 3) return { parent: parent.id, depth: parent.depth + 1 };
  return {
    parent: parent.parent ? relationId(parent.parent) : undefined,
    depth: 3,
    quote: forumBodyText(parent.body, parent.markdown).slice(0, 5000),
    quotedPost: parent.id,
  };
}
export async function reply(
  context: ForumWriteContext,
  data: ForumActionInput<'reply'>,
): Promise<ForumActionResult> {
  const { payload, req, user, db } = context;
  await authorizeForumThread(payload, req, data.thread, data.locale);
  await db.execute(sql`SELECT id FROM threads WHERE id=${data.thread} FOR UPDATE`);
  const thread = await authorizeForumThread(payload, req, data.thread, data.locale);
  if (thread.isLocked || thread.deletedAt) throw new AuthError('forbidden', 403);
  let placement: ReturnType<typeof replyPlacement> = { depth: 0, parent: undefined };
  if (data.parent) {
    const parent = await payload.findByID({
      collection: 'posts_forum',
      id: data.parent,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (relationId(parent.thread) !== thread.id || parent.status !== 'visible')
      throw new AuthError('validation', 400);
    placement = replyPlacement(parent);
  }
  await assertForumImages(context, data.images);
  await assertPostAllowed(context, data.body);
  // Both entry points share this discussion. Only new text comments on blog posts
  // publish immediately, without counting as a moderator's approval.
  const isPostComment =
    thread.linkedCollection === 'posts' && Boolean(thread.linkedId) && !data.images.length;
  const moderation = isPostComment
    ? ({ status: user.shadowBannedAt ? 'pending' : 'visible' } as const)
    : await ModerationPipeline.check(
        { body: data.body, language: thread.language, author: user, images: data.images },
        context,
      );
  req.context.moderationChecked = true;
  const post = await payload.create({
    collection: 'posts_forum',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      thread: thread.id,
      author: user.id,
      body: forumLexicalBody(data.body),
      markdown: data.body,
      images: data.images,
      ...placement,
      ...moderation,
    },
  });
  return { ok: true, id: post.id, ...(post.status === 'visible' ? {} : { pending: true }) };
}
async function loadOwnedTarget(
  context: ForumWriteContext,
  data: { post?: number; thread?: number; locale: Locale },
) {
  const { payload, req, db } = context;
  if (data.post) {
    const initial = await payload.findByID({
      collection: 'posts_forum',
      id: data.post,
      req,
      overrideAccess: false,
      depth: 0,
    });
    await authorizeForumThread(payload, req, relationId(initial.thread), data.locale);
    await db.execute(sql`SELECT id FROM posts_forum WHERE id=${data.post} FOR UPDATE`);
    return {
      collection: 'posts_forum' as const,
      doc: await payload.findByID({
        collection: 'posts_forum',
        id: data.post,
        req,
        overrideAccess: false,
        depth: 0,
      }),
    };
  }
  if (!data.thread) throw new AuthError('validation', 400);
  await authorizeForumThread(payload, req, data.thread, data.locale);
  await db.execute(sql`SELECT id FROM threads WHERE id=${data.thread} FOR UPDATE`);
  return {
    collection: 'threads' as const,
    doc: await authorizeForumThread(payload, req, data.thread, data.locale),
  };
}
export async function editPost(
  context: ForumWriteContext,
  data: ForumActionInput<'edit'>,
): Promise<ForumActionResult> {
  const { payload, req } = context;
  const target = await loadOwnedTarget(context, data);
  if (!canEditForumPost(context.user, target.doc)) throw new AuthError('forbidden', 403);
  if (data.images) await assertForumImages(context, data.images);
  const thread =
    target.collection === 'threads'
      ? target.doc
      : await authorizeForumThread(
          payload,
          req,
          relationId((target.doc as PostsForum).thread),
          data.locale,
        );
  await assertPostAllowed(context, data.body);
  const moderation = await ModerationPipeline.check(
    {
      body: data.body,
      language: (thread as Thread).language,
      author: context.user,
      images: data.images ?? target.doc.images ?? [],
      exclude: { collection: target.collection, id: target.doc.id },
    },
    context,
  );
  await payload.create({
    collection: 'postRevisions',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      ...(target.collection === 'threads' ? { thread: target.doc.id } : { post: target.doc.id }),
      body: target.doc.body,
      markdown: target.doc.markdown,
    },
  });
  req.context.moderationChecked = true;
  await payload.update({
    collection: target.collection,
    id: target.doc.id,
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      body: forumLexicalBody(data.body),
      markdown: data.body,
      editedAt: new Date().toISOString(),
      ...moderation,
      ...(data.images ? { images: data.images } : {}),
    },
  });
  return { ok: true, id: target.doc.id };
}
export async function deletePost(
  context: ForumWriteContext,
  data: ForumActionInput<'delete'>,
): Promise<ForumActionResult> {
  const { payload, req, db } = context;
  const target = await loadOwnedTarget(context, data);
  if (!canDeleteForumPost(context.user, target.doc)) throw new AuthError('forbidden', 403);
  if (!target.doc.deletedAt) {
    await payload.update({
      collection: target.collection,
      id: target.doc.id,
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        body: forumLexicalBody('…'),
        markdown: '',
        images: [],
        deletedAt: new Date().toISOString(),
      },
    });
    if (target.collection === 'posts_forum')
      await db.execute(
        sql`UPDATE posts_forum SET quote=NULL WHERE quoted_post_id=${target.doc.id}`,
      );
  }
  return { ok: true, id: target.doc.id };
}
