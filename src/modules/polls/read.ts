import 'server-only';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { canWriteForum } from '@/modules/forum/policy';
import { relationId } from '@/modules/public-content/sanitize';
import { getSitePolicy } from '@/modules/settings/runtime';

import { isAvailable, isOpen, summarize } from './model';
import { panelPolls } from './panel';
import { pollTally } from './tally';

import type { Locale } from '@/i18n/config';
import type { ContentViewer } from '@/modules/access/viewer';
import type { Where } from 'payload';

type PollScope = { page?: number; id?: number; featured?: boolean; live?: number };

function publication(now: string): Where[] {
  return [
    { _status: { equals: 'published' } },
    { title: { exists: true } },
    { or: [{ publishedAt: { exists: false } }, { publishedAt: { less_than_equal: now } }] },
  ];
}

export async function listPolls(
  { payload, req, user }: ContentViewer,
  locale: Locale,
  { page = 1, id, featured, live }: PollScope = {},
) {
  const { features } = await getSitePolicy();
  if (!features.polls) throw new AuthError('forbidden', 404);
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const where: Where[] = publication(iso);
  if (id) where.push({ id: { equals: id } });
  if (featured) where.push({ endsAt: { greater_than: iso } });
  const source = {
    collection: 'polls',
    req,
    locale,
    overrideAccess: false,
    fallbackLocale: false,
    depth: 0,
  } as const;
  const result =
    live !== undefined
      ? await panelPolls(
          (query) => payload.find({ ...source, ...query, where: { and: [...where, query.where] } }),
          iso,
          page,
          live,
        )
      : await payload.find({
          ...source,
          where: { and: where },
          limit: featured || id ? 1 : 8,
          page,
          // Keep active ballots ahead of past results across archive pages.
          sort: featured ? ['-createdAt', '-id'] : ['-endsAt', '-id'],
        });
  const visible = result.docs.filter((poll) => isAvailable(poll, now));
  const links = visible.flatMap((poll) => {
    const post = relationId(poll.resultPost);
    return post && !isOpen(poll.endsAt, now) ? [post] : [];
  });
  const [counts, posts] = await Promise.all([
    pollTally(
      payload.db.drizzle,
      visible.map((poll) => poll.id),
      user?.id,
    ),
    links.length && features.blog
      ? payload.find({
          collection: 'posts',
          req,
          locale,
          overrideAccess: false,
          fallbackLocale: false,
          depth: 0,
          limit: links.length,
          where: { and: [...publication(iso), { id: { in: links } }] },
          select: { slug: true, title: true },
        })
      : null,
  ]);

  return {
    items: visible.map((poll) => {
      const open = isOpen(poll.endsAt, now);
      const post = open
        ? undefined
        : posts?.docs.find((article) => article.id === relationId(poll.resultPost));
      return {
        id: poll.id,
        title: poll.title,
        endsAt: poll.endsAt,
        open,
        guest: !user,
        canVote: open && canWriteForum(user),
        result: post?.slug && post.title ? { slug: post.slug, title: post.title } : null,
        ...summarize(
          poll,
          counts.filter((row) => row.pollId === poll.id),
        ),
      };
    }),
    page: result.page ?? page,
    totalPages: result.totalPages,
    live: 'live' in result ? result.live : 1,
    totalLive: 'totalLive' in result ? result.totalLive : 0,
    hasNext: result.hasNextPage,
    editor: isEditor(user),
  };
}
export type PollDisplay = Awaited<ReturnType<typeof listPolls>>['items'][number];
