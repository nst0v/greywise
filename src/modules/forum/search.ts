import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { averageReviewMinutes } from '@/modules/moderation/review-time';
import { record, relationId } from '@/modules/public-content/sanitize';

import { decodeCursor, encodeCursor } from './cursor';
import { forumPageSize, readAuthors, readCategories, summary, threadSelect } from './queries';
import { visibleThreadsSql } from './visibility';

import type { ForumPage, ForumThreadSummary } from './types';
import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest } from 'payload';

export async function searchForum(
  payload: Payload,
  req: PayloadRequest,
  input: { q: string; locale: Locale; cursor?: string },
): Promise<ForumPage<ForumThreadSummary>> {
  const categories = await readCategories(payload, req, input.locale);
  if (!categories.length) return { items: [], nextCursor: null };
  const scope = `search:${input.q.toLowerCase()}:${input.locale}`;
  const cursor = decodeCursor(input.cursor, scope, 1);
  const before = typeof cursor?.[0] === 'number' ? cursor[0] : 2147483647;
  const visibility = await visibleThreadsSql(
    req,
    categories.map((category) => category.id),
  );
  const pattern = `%${input.q.replace(/[\\%_]/gu, '\\$&')}%`;
  const result = await payload.db.drizzle.execute(sql`
    SELECT t.id FROM threads t WHERE t.id < ${before}
      AND ${visibility}
      AND (
        (t.language='ru' AND to_tsvector('russian',coalesce(t.title,'') || ' ' || portal_lexical_text(t.body)) @@ plainto_tsquery('russian',${input.q}))
        OR (t.language IN ('uk','other') AND (portal_unaccent(lower(coalesce(t.title,'') || ' ' || portal_lexical_text(t.body))) ILIKE portal_unaccent(lower(${pattern}))
          OR portal_unaccent(lower(coalesce(t.title,'') || ' ' || portal_lexical_text(t.body))) % portal_unaccent(lower(${input.q}))))
        OR EXISTS(SELECT 1 FROM posts_forum p WHERE p.thread_id=t.id AND p.status='visible' AND p.deleted_at IS NULL AND (
          to_tsvector('russian',portal_lexical_text(p.body)) @@ plainto_tsquery('russian',${input.q})
          OR portal_unaccent(lower(portal_lexical_text(p.body))) ILIKE portal_unaccent(lower(${pattern}))
        ))
      ) ORDER BY t.id DESC LIMIT ${forumPageSize + 1}`);
  const ids = result.rows.slice(0, forumPageSize).map((row) => Number(row.id));
  if (!ids.length) return { items: [], nextCursor: null };
  // Payload remains the authority for access even when search candidates came from SQL.
  const threads = await payload.find({
    collection: 'threads',
    req,
    locale: input.locale,
    overrideAccess: false,
    depth: 0,
    pagination: false,
    limit: ids.length,
    sort: '-id',
    where: { id: { in: ids } },
    select: threadSelect,
  });
  const authors = await readAuthors(
    payload,
    req,
    threads.docs.map((thread) => relationId(thread.author) ?? 0),
    input.locale,
  );
  const reviewMinutes = await averageReviewMinutes(payload);
  return {
    items: threads.docs.map((doc) => summary(record(doc), categories, authors, reviewMinutes)),
    nextCursor: result.rows.length > forumPageSize ? encodeCursor(scope, [ids.at(-1) ?? 0]) : null,
  };
}
