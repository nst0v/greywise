import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { demoClipUrl } from '@/modules/demo/channel';
import { averageReviewMinutes } from '@/modules/moderation/review-time';
import { record, text, relationId } from '@/modules/public-content/sanitize';
import { reactionTypes } from '@/modules/schema/community-constants';

import { authorizeForumThread } from './authorize';
import { cursorWhere, decodeCursor, encodeCursor } from './cursor';
import { forumImageUrl } from './image-token';
import { forumBodyText, renderForumMarkdown } from './markdown';
import { forumPageSize, forumViewer, readAuthors, readCategories, summary } from './queries';

import type { CursorOrder, CursorValue } from './cursor';
import type {
  ForumImage,
  ForumLinkedContent,
  ForumPost,
  ForumPostSort,
  ForumReactions,
  ForumThreadPage,
} from './types';
import type { Locale } from '@/i18n/config';
import type { Thread } from '@/payload-types';
import type { Payload, PayloadRequest, Where } from 'payload';

export const emptyReactions = (): ForumReactions =>
  Object.fromEntries(
    reactionTypes.map((type) => [type, { count: 0, active: false }]),
  ) as ForumReactions;
export async function readReactions(
  payload: Payload,
  req: PayloadRequest,
  threadId: number,
  postIds: number[],
) {
  const result = await payload.db.drizzle.execute(sql`
    SELECT target_collection, target_id, type, count(*)::int AS count,
      bool_or(user_id=${req.user?.id ?? 0}) AS active FROM reactions
    WHERE (target_collection='threads' AND target_id=${threadId})
      OR (target_collection='posts_forum' AND target_id IN (${sql.join(postIds.length ? postIds.map((id) => sql`${id}`) : [sql`0`], sql`, `)}))
    GROUP BY target_collection,target_id,type`);
  const thread = emptyReactions();
  const posts = new Map<number, ForumReactions>(postIds.map((id) => [id, emptyReactions()]));
  for (const row of result.rows) {
    const type = reactionTypes.find((candidate) => candidate === row.type);
    const target = row.target_collection === 'threads' ? thread : posts.get(Number(row.target_id));
    if (type && target) target[type] = { count: Number(row.count), active: row.active === true };
  }
  return { thread, posts };
}
export function forumImages(value: unknown): ForumImage[] {
  return Array.isArray(value)
    ? value.flatMap((image) => {
        const id = relationId(image);
        return id ? [{ id, url: forumImageUrl(id), alt: '' }] : [];
      })
    : [];
}
async function linkedContent(
  payload: Payload,
  req: PayloadRequest,
  thread: Thread,
  locale: Locale,
): Promise<ForumLinkedContent | null> {
  const collection = (['videos', 'tracks', 'events', 'posts', 'news'] as const).find(
    (candidate) => candidate === thread.linkedCollection,
  );
  if (!collection || !thread.linkedId) return null;
  const source = await payload.findByID({
    collection,
    id: thread.linkedId,
    req,
    locale,
    overrideAccess: false,
    depth: 0,
  });
  if (collection === 'videos' && thread.demo && source.demo && 'externalId' in source) {
    const url = demoClipUrl(text(source.externalId));
    if (url) return { title: thread.title, url, kind: collection };
  }
  let url = `/${locale}/${({ videos: 'watch', tracks: 'music', events: 'events', posts: 'journal', news: 'news' } as const)[collection]}/${encodeURIComponent(text(source.slug))}`;
  if (collection === 'tracks' && 'album' in source && source.album) {
    const album = await payload.findByID({
      collection: 'albums',
      id: relationId(source.album) ?? 0,
      req,
      locale,
      overrideAccess: false,
      depth: 0,
      select: { slug: true },
    });
    url = `/${locale}/music/${encodeURIComponent(text(album.slug))}/${encodeURIComponent(text(source.slug))}`;
  }
  return { title: source.title, url, kind: collection };
}
export async function readThread(
  payload: Payload,
  req: PayloadRequest,
  input: { id: number; locale: Locale; sort: ForumPostSort; cursor?: string },
): Promise<ForumThreadPage> {
  const thread = await authorizeForumThread(payload, req, input.id, input.locale);
  const order: CursorOrder[] =
    input.sort === 'top'
      ? [
          { field: 'reactionsCount', descending: true },
          { field: 'id', descending: true },
        ]
      : [
          { field: 'createdAt', descending: input.sort === 'newest' },
          { field: 'id', descending: input.sort === 'newest' },
        ];
  const scope = `posts:${thread.id}:${input.sort}`;
  const cursor = decodeCursor(input.cursor, scope, order.length);
  const constraints: Where[] = [{ thread: { equals: thread.id } }];
  if (cursor) constraints.push(cursorWhere(order, cursor));
  const [result, categories] = await Promise.all([
    payload.find({
      collection: 'posts_forum',
      req,
      overrideAccess: false,
      depth: 0,
      limit: forumPageSize + 1,
      pagination: false,
      sort: order.map((entry) => `${entry.descending ? '-' : ''}${entry.field}`),
      where: { and: constraints },
    }),
    readCategories(payload, req, input.locale),
  ]);
  const docs = result.docs.slice(0, forumPageSize);
  const [authors, reactions, followed, linked, reviewMinutes] = await Promise.all([
    readAuthors(
      payload,
      req,
      [relationId(thread.author) ?? 0, ...docs.map((post) => relationId(post.author) ?? 0)],
      input.locale,
    ),
    readReactions(
      payload,
      req,
      thread.id,
      docs.map((post) => post.id),
    ),
    req.user
      ? payload.count({
          collection: 'threadSubscriptions',
          req,
          overrideAccess: false,
          where: { and: [{ thread: { equals: thread.id } }, { user: { equals: req.user.id } }] },
        })
      : Promise.resolve({ totalDocs: 0 }),
    linkedContent(payload, req, thread, input.locale),
    averageReviewMinutes(payload),
  ]);
  const raw = record(thread);
  const body = thread.deletedAt ? '' : text(raw.markdown) || forumBodyText(thread.body);
  const last = docs.at(-1);
  return {
    thread: {
      ...summary(raw, categories, authors, reviewMinutes),
      body,
      html: renderForumMarkdown(body),
      images: thread.deletedAt ? [] : forumImages(raw.images),
      reactions: reactions.thread,
      editedAt: text(raw.editedAt) || null,
      deletedAt: thread.deletedAt ?? null,
      following: followed.totalDocs > 0,
      linkedContent: linked,
    },
    posts: docs.map((post): ForumPost => {
      const source = record(post);
      const author = authors.get(relationId(post.author) ?? 0) ?? {
        id: 0,
        nickname: '',
        isArtist: false,
      };
      const body = post.deletedAt ? '' : text(source.markdown) || forumBodyText(post.body);
      return {
        id: post.id,
        moderationStatus: post.status,
        averageReviewMinutes: reviewMinutes,
        moderationReason: Array.isArray(post.moderationReasons)
          ? text(record(post.moderationReasons[0]).code)
          : undefined,
        parent: relationId(post.parent) ?? null,
        depth: post.depth,
        body,
        html: renderForumMarkdown(body),
        quote: post.deletedAt ? null : text(source.quote) || null,
        author,
        isOfficial: author.isArtist,
        createdAt: post.createdAt,
        editedAt: post.editedAt ?? null,
        deletedAt: post.deletedAt ?? null,
        images: post.deletedAt ? [] : forumImages(source.images),
        reactions: reactions.posts.get(post.id) ?? emptyReactions(),
      };
    }),
    nextCursor:
      result.docs.length > forumPageSize && last
        ? encodeCursor(
            scope,
            order.map((entry): CursorValue => {
              const value: unknown = Reflect.get(last, entry.field);
              return typeof value === 'string' || typeof value === 'number' ? value : null;
            }),
          )
        : null,
    viewer: forumViewer(req),
  };
}
