import 'server-only';

import { createLocalReq } from 'payload';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { readPostComments } from '@/modules/content-actions/post-comments';
import { assertContentAccess } from '@/modules/content-actions/service';
import { relationId } from '@/modules/public-content/sanitize';
import { getSitePolicy } from '@/modules/settings/runtime';

import { authorizeForumThread } from './authorize';
import { decodeCursor, encodeCursor } from './cursor';
import { readThread } from './detail';
import {
  forumPageSize,
  forumViewer,
  listThreads,
  readAuthors,
  readCategories,
  requireModerator,
} from './queries';
import { forumReadName, forumReadSchemas } from './read-schema';
import { searchForum } from './search';
import { recordForumView } from './views';

import type { Locale } from '@/i18n/config';
import type { Payload, PayloadRequest } from 'payload';

export async function forumContext(headers: Headers) {
  if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const active = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : undefined;
  const req = await createLocalReq({ user: active, req: { headers } }, payload);
  return { payload, req };
}
export async function readActivity(
  payload: Payload,
  req: PayloadRequest,
  input: { thread: number; since: string; locale: Locale },
) {
  await authorizeForumThread(payload, req, input.thread, input.locale);
  const result = await payload.count({
    collection: 'posts_forum',
    req,
    overrideAccess: false,
    where: {
      and: [
        { thread: { equals: input.thread } },
        { createdAt: { greater_than: input.since } },
        { deletedAt: { exists: false } },
      ],
    },
  });
  return { count: result.totalDocs };
}
export async function runForumRead(action: string, input: unknown, headers: Headers) {
  const name = forumReadName.safeParse(action);
  if (!name.success) throw new AuthError('forbidden', 404);
  const { payload, req } = await forumContext(headers);
  if (name.data === 'comments') {
    const parsed = forumReadSchemas.comments.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    if (!(await getSitePolicy()).features.forum) throw new AuthError('forbidden', 404);
    await assertContentAccess(payload, req, 'posts', parsed.data.id, parsed.data.locale);
    return readPostComments(payload, req, parsed.data);
  }
  if (name.data === 'categories') {
    const parsed = forumReadSchemas.categories.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    return {
      categories: await readCategories(payload, req, parsed.data.locale),
      viewer: forumViewer(req),
    };
  }
  if (name.data === 'threads') {
    const parsed = forumReadSchemas.threads.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    return listThreads(payload, req, parsed.data);
  }
  if (name.data === 'thread') {
    const parsed = forumReadSchemas.thread.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    const page = await readThread(payload, req, parsed.data);
    if (!parsed.data.cursor) await recordForumView(payload, req, parsed.data.id);
    return page;
  }
  if (name.data === 'search') {
    const parsed = forumReadSchemas.search.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    return searchForum(payload, req, parsed.data);
  }
  if (name.data === 'mentions') {
    const parsed = forumReadSchemas.mentions.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    if (!req.user) throw new AuthError('credentials', 401);
    // Suggestions expose public nicknames only, never email, flags or profile preferences.
    const users = await payload.find({
      collection: 'users',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 8,
      pagination: false,
      sort: 'nickname',
      where: {
        and: [
          { nickname: { like: parsed.data.q } },
          { bannedAt: { exists: false } },
          { deletedAt: { exists: false } },
          { anonymizedAt: { exists: false } },
        ],
      },
      select: { nickname: true },
    });
    return { items: users.docs.map((user) => ({ id: user.id, nickname: user.nickname })) };
  }
  if (name.data === 'activity') {
    const parsed = forumReadSchemas.activity.safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    return readActivity(payload, req, parsed.data);
  }
  const parsed = forumReadSchemas.reactors.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  requireModerator(req);
  const data = parsed.data;
  if (data.collection === 'threads') await authorizeForumThread(payload, req, data.id, data.locale);
  else {
    const post = await payload.findByID({
      collection: 'posts_forum',
      id: data.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    await authorizeForumThread(payload, req, relationId(post.thread) ?? 0, data.locale);
  }
  const scope = `reactors:${data.collection}:${data.id}:${data.type ?? ''}`;
  const cursor = decodeCursor(data.cursor, scope, 1);
  // Moderator capability permits this narrow projection of other members' reactions.
  const rows = await payload.find({
    collection: 'reactions',
    req,
    overrideAccess: true,
    depth: 0,
    limit: forumPageSize + 1,
    pagination: false,
    sort: '-id',
    where: {
      and: [
        { targetCollection: { equals: data.collection } },
        { targetId: { equals: data.id } },
        ...(data.type ? [{ type: { equals: data.type } }] : []),
        ...(cursor ? [{ id: { less_than: cursor[0] } }] : []),
      ],
    },
    select: { user: true },
  });
  const docs = rows.docs.slice(0, forumPageSize);
  const authors = await readAuthors(
    payload,
    req,
    docs.map((row) => relationId(row.user) ?? 0),
    data.locale,
  );
  return {
    items: [...authors.values()],
    nextCursor:
      rows.docs.length > forumPageSize ? encodeCursor(scope, [docs.at(-1)?.id ?? 0]) : null,
  };
}
