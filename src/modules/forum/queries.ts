import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { cache } from 'react';

import { hasRole } from '@/access';
import { portal } from '@/config/portal';
import { AuthError } from '@/modules/auth/errors';
import { averageReviewMinutes } from '@/modules/moderation/review-time';
import { record, text, number, relationId } from '@/modules/public-content/sanitize';

import { cursorWhere, decodeCursor, encodeCursor } from './cursor';
import { visibleThreadsSql } from './visibility';

import type { CursorOrder, CursorValue } from './cursor';
import type {
  ForumAuthor,
  ForumCategory,
  ForumThreadSummary,
  ForumPage,
  ForumViewer,
  ForumListFilter,
} from './types';
import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest, Where } from 'payload';

export const forumPageSize = 20;
export function forumViewer(req: PayloadRequest): ForumViewer {
  const active = Boolean(
    req.user && !req.user.bannedAt && !req.user.deletedAt && !req.user.anonymizedAt,
  );
  return {
    ...(active && req.user ? { id: req.user.id } : {}),
    canPost: active && !(req.user?.mutedUntil && Date.parse(req.user.mutedUntil) > Date.now()),
    canModerate: hasRole(req.user, ['admin', 'moderator']),
    isArtist: hasRole(req.user, ['artist']),
  };
}
// The layout and its page share the same viewer and locale within one server render.
export const readCategories = cache(async function readCategories(
  payload: Payload,
  req: PayloadRequest,
  locale: Locale,
): Promise<ForumCategory[]> {
  const result = await payload.find({
    collection: 'forumCategories',
    req,
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    depth: 0,
    limit: 100,
    pagination: false,
    sort: 'sort',
    where: {
      and: [
        { isHidden: { not_equals: true } },
        { title: { exists: true } },
        { slug: { exists: true } },
      ],
    },
    select: {
      slug: true,
      title: true,
      description: true,
      icon: true,
      isVipOnly: true,
      isAdult: true,
      threadsCount: true,
      postsCount: true,
      lastPostAt: true,
    },
  });
  const visibility = await visibleThreadsSql(
    req,
    result.docs.map((category) => category.id),
  );
  const counts = await payload.db.drizzle.execute(sql`SELECT t.category_id,count(*)::int AS threads,
    coalesce(sum(t.replies_count),0)::int AS posts,max(coalesce(t.last_post_at,t.created_at)) AS activity
    FROM threads t WHERE ${visibility} GROUP BY t.category_id`);
  return result.docs.map((category) => {
    const doc = record(category);
    const count = counts.rows.find((row) => Number(row.category_id) === category.id);
    return {
      id: category.id,
      slug: text(category.slug),
      title: category.title,
      description: text(category.description),
      icon: text(doc.icon),
      isVipOnly: Boolean(category.isVipOnly),
      isAdult: Boolean(category.isAdult),
      threadsCount: Number(count?.threads ?? 0),
      postsCount: Number(count?.posts ?? 0),
      lastPostAt:
        count?.activity instanceof Date
          ? count.activity.toISOString()
          : text(count?.activity) || null,
    };
  });
});
export async function readAuthors(
  payload: Payload,
  req: PayloadRequest,
  ids: number[],
  locale: Locale,
): Promise<Map<number, ForumAuthor>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  // Only public identity fields are projected, after authorizing their forum records.
  const result = await payload.find({
    collection: 'users',
    req,
    overrideAccess: true,
    depth: 0,
    pagination: false,
    limit: unique.length,
    where: { id: { in: unique } },
    select: { nickname: true, roles: true, anonymizedAt: true, privacy: true, pinnedBadges: true },
  });
  const pinned = result.docs.flatMap((user) =>
    user.privacy?.showBadges && !user.privacy.hideActivity && !user.anonymizedAt
      ? (user.pinnedBadges ?? [])
          .slice(0, 2)
          .map(relationId)
          .filter((id): id is number => id !== undefined)
      : [],
  );
  const awards = pinned.length
    ? await payload.find({
        collection: 'userBadges',
        req,
        overrideAccess: true,
        depth: 0,
        limit: pinned.length,
        where: { id: { in: pinned }, user: { in: unique }, revokedAt: { exists: false } },
        select: { user: true, badge: true },
      })
    : null;
  const badgeIds = [
    ...new Set(
      awards?.docs
        .map((award) => relationId(award.badge))
        .filter((id): id is number => id !== undefined) ?? [],
    ),
  ];
  const badgeRecords = badgeIds.length
    ? await payload.find({
        collection: 'badges',
        locale,
        req,
        overrideAccess: true,
        depth: 0,
        limit: badgeIds.length,
        where: { id: { in: badgeIds }, isActive: { equals: true } },
        select: { code: true, title: true, rarity: true },
      })
    : null;
  return new Map(
    result.docs.map((user) => [
      user.id,
      {
        id: user.id,
        nickname: user.anonymizedAt ? '' : user.nickname,
        isArtist: !user.anonymizedAt && user.roles.includes('artist'),
        badges:
          user.privacy?.showBadges && !user.privacy.hideActivity && !user.anonymizedAt
            ? (user.pinnedBadges ?? []).slice(0, 2).flatMap((pinned) => {
                const award = awards?.docs.find(
                  (candidate) =>
                    candidate.id === relationId(pinned) && relationId(candidate.user) === user.id,
                );
                const badge = badgeRecords?.docs.find(
                  (candidate) => candidate.id === relationId(award?.badge),
                );
                return badge
                  ? [{ code: badge.code, title: badge.title, rarity: badge.rarity }]
                  : [];
              })
            : [],
      },
    ]),
  );
}
export function summary(
  doc: Record<string, unknown>,
  categories: ForumCategory[],
  authors: Map<number, ForumAuthor>,
  reviewMinutes: number = portal.moderation.averageReviewMinutes,
): ForumThreadSummary {
  const category = categories.find((candidate) => candidate.id === relationId(doc.category));
  const authorId = relationId(doc.author) ?? 0;
  return {
    id: number(doc.id) ?? 0,
    title: text(doc.title),
    moderationStatus: doc.status === 'pending' || doc.status === 'hidden' ? doc.status : 'visible',
    averageReviewMinutes: reviewMinutes,
    moderationReason: Array.isArray(doc.moderationReasons)
      ? text(record(doc.moderationReasons[0]).code)
      : undefined,
    category: { id: category?.id ?? 0, slug: category?.slug ?? '', title: category?.title ?? '' },
    author: authors.get(authorId) ?? { id: authorId, nickname: '', isArtist: false },
    language: text(doc.language),
    isPinned: Boolean(doc.isPinned),
    isLocked: Boolean(doc.isLocked),
    isOfficial: Boolean(doc.isOfficial),
    repliesCount: number(doc.repliesCount) ?? 0,
    reactionsCount: number(doc.reactionsCount) ?? 0,
    viewsCount: number(doc.viewsCount) ?? 0,
    createdAt: text(doc.createdAt),
    lastPostAt: text(doc.lastPostAt) || null,
  };
}
export type ThreadListInput = {
  locale: Locale;
  category?: string;
  filter: ForumListFilter;
  language?: string;
  cursor?: string;
};
export function threadOrder(filter: ForumListFilter): CursorOrder[] {
  const field = filter === 'hot' ? 'hotScore' : filter === 'top' ? 'reactionsCount' : 'createdAt';
  return [
    { field: 'isPinned', descending: true },
    { field, descending: true },
    { field: 'id', descending: true },
  ];
}
export const threadSelect = {
  status: true,
  moderationReasons: true,
  title: true,
  category: true,
  author: true,
  language: true,
  isPinned: true,
  isLocked: true,
  isOfficial: true,
  repliesCount: true,
  reactionsCount: true,
  viewsCount: true,
  createdAt: true,
  lastPostAt: true,
  hotScore: true,
} as const;
export async function listThreads(
  payload: Payload,
  req: PayloadRequest,
  input: ThreadListInput,
): Promise<ForumPage<ForumThreadSummary>> {
  const categories = await readCategories(payload, req, input.locale);
  const category = input.category
    ? categories.find((entry) => entry.slug === input.category)
    : undefined;
  if (input.category && !category) throw new AuthError('forbidden', 404);
  if ((input.filter === 'mine' || input.filter === 'followed') && !req.user)
    throw new AuthError('credentials', 401);
  const constraints: Where[] = [
    { category: { in: category ? [category.id] : categories.map((entry) => entry.id) } },
    { deletedAt: { exists: false } },
    {
      or: [
        { linkedCollection: { exists: false } },
        { linkedCollection: { not_equals: 'fanUploads' } },
      ],
    },
  ];
  if (input.language) constraints.push({ language: { equals: input.language } });
  if (input.filter === 'unanswered') constraints.push({ repliesCount: { equals: 0 } });
  if (input.filter === 'top')
    constraints.push({
      createdAt: { greater_than_equal: new Date(Date.now() - 7 * 86400000).toISOString() },
    });
  if (input.filter === 'mine') constraints.push({ author: { equals: req.user?.id } });
  const order = threadOrder(input.filter);
  const scope = JSON.stringify([
    input.category ?? '',
    input.filter,
    input.language ?? '',
    input.locale,
  ]);
  const cursor = decodeCursor(input.cursor, scope, order.length);
  if (cursor) constraints.push(cursorWhere(order, cursor));
  if (input.filter === 'followed') {
    const visibility = await visibleThreadsSql(
      req,
      category ? [category.id] : categories.map((entry) => entry.id),
    );
    const after = cursor
      ? sql`AND (t.is_pinned < ${cursor[0]} OR (t.is_pinned=${cursor[0]} AND t.created_at<${cursor[1]}::timestamptz) OR (t.is_pinned=${cursor[0]} AND t.created_at=${cursor[1]}::timestamptz AND t.id<${cursor[2]}))`
      : sql``;
    const followed = await payload.db.drizzle.execute(sql`SELECT t.id FROM threads t
      INNER JOIN thread_subscriptions s ON s.thread_id=t.id AND s.user_id=${req.user?.id}
      WHERE ${visibility} ${input.language ? sql`AND t.language=${input.language}` : sql``} ${after}
      ORDER BY t.is_pinned DESC,t.created_at DESC,t.id DESC LIMIT ${forumPageSize + 1}`);
    constraints.push({ id: { in: followed.rows.map((row) => Number(row.id)) } });
  }
  const result = await payload.find({
    collection: 'threads',
    req,
    locale: input.locale,
    overrideAccess: false,
    depth: 0,
    limit: forumPageSize + 1,
    pagination: false,
    sort: order.map((entry) => `${entry.descending ? '-' : ''}${entry.field}`),
    where: { and: constraints },
    select: threadSelect,
  });
  const docs = result.docs.slice(0, forumPageSize);
  const authors = await readAuthors(
    payload,
    req,
    docs.flatMap((doc) => (relationId(doc.author) ? [relationId(doc.author) ?? 0] : [])),
    input.locale,
  );
  const reviewMinutes = await averageReviewMinutes(payload);
  const last = docs.at(-1);
  return {
    items: docs.map((doc) => summary(record(doc), categories, authors, reviewMinutes)),
    nextCursor:
      result.docs.length > forumPageSize && last
        ? encodeCursor(
            scope,
            order.map((entry): CursorValue => {
              const value: unknown = Reflect.get(last, entry.field);
              return typeof value === 'boolean' ||
                typeof value === 'number' ||
                typeof value === 'string'
                ? value
                : null;
            }),
          )
        : null,
  };
}
export function requireModerator(req: PayloadRequest): void {
  if (!hasRole(req.user, ['admin', 'moderator'])) throw new AuthError('forbidden', 403);
}
