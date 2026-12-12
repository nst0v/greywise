import 'server-only';

import { cursorWhere, decodeCursor, encodeCursor } from '@/modules/forum/cursor';
import { forumBodyText } from '@/modules/forum/markdown';
import { forumPageSize } from '@/modules/forum/queries';
import { publicImage, relationId } from '@/modules/public-content/sanitize';

import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest, Where } from 'payload';

export type CommentPage = {
  total: number;
  locked: boolean;
  nextCursor: string | null;
  items: {
    id: number;
    nickname: string | null;
    avatar?: string;
    body: string;
    createdAt: string;
  }[];
};

const order = [
  { field: 'createdAt', descending: true },
  { field: 'id', descending: true },
];

// Called after authorizing the full post, never for a teaser. The count uses
// the same visibility filters as the preview, including viewer-specific blocks.
export async function readPostComments(
  payload: Payload,
  req: PayloadRequest,
  input: { id: number; locale: Locale; cursor?: string },
  limit = forumPageSize,
): Promise<CommentPage> {
  const { id, locale } = input;
  const read = { req, locale, overrideAccess: false, depth: 0 } as const;
  const result = await payload.find({
    ...read,
    collection: 'threads',
    limit: 1,
    where: {
      linkedCollection: { equals: 'posts' },
      linkedId: { equals: id },
      linkedPublished: { equals: true },
      status: { equals: 'visible' },
      deletedAt: { exists: false },
    },
    select: { isLocked: true },
  });
  const thread = result.docs[0];
  if (!thread) return { total: 0, items: [], locked: false, nextCursor: null };
  const scope = 'post-comments:' + thread.id;
  const cursor = decodeCursor(input.cursor, scope, order.length);
  const filters: Where[] = [
    { thread: { equals: thread.id } },
    { status: { equals: 'visible' } },
    { deletedAt: { exists: false } },
  ];
  if (cursor) filters.push(cursorWhere(order, cursor));
  const replies = await payload.find({
    ...read,
    collection: 'posts_forum',
    limit,
    sort: ['-createdAt', '-id'],
    where: { and: filters },
    select: { author: true, body: true, markdown: true, createdAt: true },
  });
  const ids = [
    ...new Set(replies.docs.map((post) => relationId(post.author)).filter((n) => n !== undefined)),
  ];
  // User documents are private. Only expose the forum alias and an avatar
  // from a public profile. Never serialize the relationship itself.
  const authors = ids.length
    ? (
        await payload.find({
          collection: 'users',
          req,
          locale,
          overrideAccess: true,
          depth: 1,
          limit: ids.length,
          where: { id: { in: ids }, anonymizedAt: { exists: false }, deletedAt: { exists: false } },
          select: { nickname: true, avatar: true, privacy: true },
        })
      ).docs
    : [];
  const byId = new Map(authors.map((author) => [author.id, author]));
  const last = replies.docs.at(-1);
  return {
    total: replies.totalDocs,
    locked: Boolean(thread.isLocked),
    nextCursor: replies.hasNextPage && last ? encodeCursor(scope, [last.createdAt, last.id]) : null,
    items: replies.docs.map((post) => {
      const author = byId.get(relationId(post.author) ?? 0);
      return {
        id: post.id,
        createdAt: post.createdAt,
        nickname: author?.nickname ?? null,
        avatar: author?.privacy?.publicProfile ? publicImage(author.avatar)?.src : undefined,
        body: forumBodyText(post.body, post.markdown),
      };
    }),
  };
}
