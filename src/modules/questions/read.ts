import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { getEntitlementLevel, isEditor } from '@/access';
import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { safetyIds } from '@/modules/account/safety-policy';
import { AuthError } from '@/modules/auth/errors';
import { decodeCursor, encodeCursor } from '@/modules/forum/cursor';
import { canWriteForum } from '@/modules/forum/policy';
import { contentPath } from '@/modules/public-content/paths';
import { getSitePolicy } from '@/modules/settings/runtime';

import { readQuota } from './quota';

import type { QuestionTab } from './policy';
import type { Locale } from '@/i18n/config';
import type { SitePolicy } from '@/modules/settings/policy';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

type QuestionSource = { collection: 'posts' | 'videos'; id: number };
type Filter = {
  locale: Locale;
  tab: QuestionTab;
  cursor?: string;
  id?: number;
  source?: QuestionSource;
  following?: number[];
  limit?: number;
};
type Reader = { payload: Payload; user?: User | null; features?: SitePolicy['features'] };
export async function questionReader(headers: Headers): Promise<Reader> {
  const payload = await getPayloadClient();
  const [{ user }, { features }] = await Promise.all([payload.auth({ headers }), getSitePolicy()]);
  if (!features.questions) throw new AuthError('forbidden', 404);
  return {
    payload,
    features,
    user: user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : null,
  };
}
const instant = z.coerce.date().transform((date) => date.toISOString());
const rowSchema = z.object({
  id: z.number(),
  nickname: z.string().nullable(),
  body: z.string(),
  language: z.enum(['ru', 'uk', 'other']),
  status: z.enum(['visible', 'pending', 'hidden']),
  created: instant,
  mine: z.boolean(),
  likes: z.coerce.number(),
  liked: z.boolean(),
  following: z.boolean(),
  saved: z.boolean(),
  answered: instant.nullable(),
  answer: z.string().nullable(),
  draftId: z.number().nullable(),
  postSlug: z.string().nullable(),
  postTitle: z.string().nullable(),
  videoSlug: z.string().nullable(),
  videoTitle: z.string().nullable(),
});
function project(row: z.infer<typeof rowSchema>) {
  const { answered, answer, postSlug, postTitle, videoSlug, videoTitle, ...info } = row;
  return {
    ...info,
    answer: answered
      ? {
          publishedAt: answered,
          body: answer,
          links: [
            ...(postSlug && postTitle
              ? [{ href: contentPath('posts', postSlug), title: postTitle }]
              : []),
            ...(videoSlug && videoTitle
              ? [{ href: contentPath('videos', videoSlug), title: videoTitle }]
              : []),
          ],
        }
      : null,
  };
}
export type QuestionItem = ReturnType<typeof project>;

function cursorClause(order: string, scope: string, cursor?: string) {
  const values = decodeCursor(cursor, scope, 3);
  if (!values) return sql`TRUE`;
  const parsed = z
    .tuple([z.number().int().nonnegative(), z.iso.datetime(), z.number().int().positive()])
    .safeParse(values);
  if (!parsed.success) throw new AuthError('validation', 400);
  const [rank, date, id] = parsed.data;
  return sql`(rank, ${sql.identifier(order)}, id) < (${rank}, ${date}::timestamptz, ${id})`;
}

const listIds = (ids: number[]) =>
  sql.join(
    (ids.length ? ids : [0]).map((id) => sql`${id}`),
    sql`,`,
  );

// Apply answer visibility before sorting and limiting, so a hidden link immediately reopens
// the question. Join both localized destinations and viewer state once per page.
export async function readQuestions({ payload, user, features: policy }: Reader, filter: Filter) {
  const { locale, tab, cursor, source, id, following, limit = 15 } = filter;
  if (!isEnabled('questions')) throw new AuthError('forbidden', 404);
  const features = policy ?? (await getSitePolicy()).features;
  if (!features.questions) return { entries: [], next: null };
  const editor = isEditor(user);
  if ((tab === 'mine' && !user) || (tab === 'saved' && !editor))
    throw new AuthError('forbidden', 403);
  const viewer = user?.id ?? 0;
  const level =
    user && (tab === 'answered' || tab === 'mine' || tab === 'saved' || id !== undefined)
      ? await getEntitlementLevel(await createLocalReq({ user }, payload))
      : 0;
  const order = tab === 'answered' ? 'answered' : 'created';
  const scope = `questions:${locale}:${tab}:${viewer}`;
  const list = !source && id === undefined && !following;
  const result = await payload.db.drizzle.execute(sql`
    WITH visible AS (
      SELECT q.id, q.body, q.language, q.status, q.created_at AS created, q.author_id=${viewer} AS mine,
        u.nickname AS nickname,
        coalesce(q.likes_count,0) AS likes, ${tab === 'popular' ? sql`coalesce(q.likes_count,0)` : sql`0`} AS rank,
        l.id IS NOT NULL AS liked, f.id IS NOT NULL AS following, b.id IS NOT NULL AS saved,
        CASE WHEN ${editor} THEN a.id END AS "draftId",
        CASE WHEN q.status='visible' AND (nullif(trim(al.body),'') IS NOT NULL
          OR (pl.slug IS NOT NULL AND coalesce(p.min_level,0)=0)
          OR (vl.slug IS NOT NULL AND coalesce(v.min_level,0)=0))
          THEN a.published_at END AS answered, al.body AS answer,
        pl.slug AS "postSlug", pl.title AS "postTitle", vl.slug AS "videoSlug", vl.title AS "videoTitle"
      FROM fan_questions q JOIN users u ON u.id=q.author_id
        AND u.anonymized_at IS NULL AND u.deleted_at IS NULL AND u.banned_at IS NULL
      LEFT JOIN question_likes l ON l.question_id=q.id AND l.user_id=${viewer}
      LEFT JOIN question_follows f ON f.question_id=q.id AND f.user_id=${viewer}
      LEFT JOIN question_bookmarks b ON b.question_id=q.id AND b.user_id=${viewer}
      LEFT JOIN question_answers a ON a.question_id=q.id AND a.deleted_at IS NULL
      LEFT JOIN question_answers_locales al ON al._parent_id=a.id AND al._locale=${locale}
        AND a._status='published' AND a.published_at<=now() AND coalesce(a.min_level,0)=0
      LEFT JOIN posts p ON ${features.blog} AND al.id IS NOT NULL AND p.id=a.post_id
        AND p._status='published' AND p.deleted_at IS NULL AND coalesce(p.min_level,0)<=${level}
        AND (p.published_at IS NULL OR p.published_at<=now())
      LEFT JOIN posts_locales pl ON pl._parent_id=p.id AND pl._locale=${locale} AND pl.title<>'' AND pl.slug<>''
      LEFT JOIN videos v ON ${features.watch} AND al.id IS NOT NULL AND v.id=a.video_id
        AND v._status='published' AND v.deleted_at IS NULL AND coalesce(v.min_level,0)<=${level}
        AND (v.published_at IS NULL OR v.published_at<=now())
      LEFT JOIN videos_locales vl ON vl._parent_id=v.id AND vl._locale=${locale} AND vl.title<>'' AND vl.slug<>''
      WHERE q.deleted_at IS NULL AND q.author_id NOT IN (${listIds(safetyIds(user?.blockedUsers))})
        AND ${tab === 'mine' ? sql`q.author_id=${viewer}` : sql`q.status='visible'`}
        ${id !== undefined ? sql`AND q.id=${id}` : sql``}
        ${source?.collection === 'posts' ? sql`AND p.id=${source.id} AND pl.slug IS NOT NULL` : sql``}
        ${source?.collection === 'videos' ? sql`AND v.id=${source.id} AND vl.slug IS NOT NULL` : sql``}
        ${following ? sql`AND q.id IN (${listIds(following)}) AND (f.id IS NOT NULL OR q.author_id=${viewer})` : sql``}
    )
    SELECT * FROM visible WHERE ${cursorClause(order, scope, cursor)}
      ${tab === 'answered' ? sql`AND answered IS NOT NULL` : sql``}
      ${list && (tab === 'popular' || tab === 'new') ? sql`AND answered IS NULL` : sql``}
      ${tab === 'saved' ? sql`AND saved` : sql``}
    ORDER BY rank DESC, ${sql.identifier(order)} DESC, id DESC LIMIT ${limit + 1}
  `);
  const entries = z.array(rowSchema).parse(result.rows.slice(0, limit)).map(project);
  const last = entries.at(-1);
  const next =
    last && result.rows.length > limit
      ? encodeCursor(scope, [
          tab === 'popular' ? last.likes : 0,
          tab === 'answered' ? (last.answer?.publishedAt ?? last.created) : last.created,
          last.id,
        ])
      : null;
  return { entries, next };
}
export async function questionPage(reader: Reader, filter: Filter) {
  const { user, payload } = reader;
  const [page, quota] = await Promise.all([
    readQuestions(reader, filter),
    user ? readQuota(payload.db.drizzle, user.id) : null,
  ]);
  return {
    ...page,
    viewer: {
      id: user?.id ?? null,
      editor: isEditor(user),
      canPost: canWriteForum(user),
      canDraftPost: isEditor(user) && Boolean(reader.features?.blog),
      quota,
    },
  };
}
export type QuestionPage = Awaited<ReturnType<typeof questionPage>>;
