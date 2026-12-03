import 'server-only';

import { createLocalReq } from 'payload';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { forumSourceCollections, syncContentThread } from '@/modules/forum/content-threads';

import type { Locale } from '@/i18n/config';
import type { ForumSource } from '@/modules/forum/content-threads';
import type { Payload, PayloadRequest } from 'payload';

const sourceFeatures = {
  videos: 'watch',
  tracks: 'music',
  events: 'events',
  posts: 'blog',
  news: 'blog',
} as const;
export { plainBody } from '@/modules/forum/content-threads';

export async function authorizeThread(
  payload: Payload,
  req: PayloadRequest,
  id: number,
  locale: Locale,
) {
  if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
  const thread = await payload.findByID({
    collection: 'threads',
    id,
    req,
    overrideAccess: false,
    depth: 0,
  });
  const collection = forumSourceCollections.find(
    (candidate) => candidate === thread.linkedCollection,
  );
  if (collection && thread.linkedId) {
    if (!isEnabled(sourceFeatures[collection])) throw new AuthError('forbidden', 404);
    const source = await payload.findByID({
      collection,
      id: thread.linkedId,
      req,
      locale,
      overrideAccess: false,
      depth: 0,
    });
    if (source._status !== 'published') throw new AuthError('forbidden', 404);
    if (collection === 'tracks' && 'album' in source && source.album) {
      await payload.findByID({
        collection: 'albums',
        id: typeof source.album === 'number' ? source.album : source.album.id,
        req,
        overrideAccess: false,
        depth: 0,
      });
    }
  }
  return thread;
}

export async function ensureDiscussion(
  payload: Payload,
  req: PayloadRequest,
  collection: ForumSource,
  source: { id: number; title?: string },
  locale: Locale,
) {
  if (!isEnabled('forum') || !req.user) throw new AuthError('forbidden', 404);
  const thread = await syncContentThread(payload, req, collection, source.id);
  if (!thread) throw new AuthError('forbidden', 404);
  return `/${locale}/community/t/${thread.id}-discussion`;
}
export async function getDiscussion(id: number, locale: Locale, headers: Headers, page = 1) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const req = await createLocalReq({ user: user ?? undefined, req: { headers } }, payload);
  const thread = await authorizeThread(payload, req, id, locale);
  const replies = await payload.find({
    collection: 'posts_forum',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 30,
    page,
    sort: 'createdAt',
    where: { thread: { equals: id } },
    select: { body: true, createdAt: true },
  });
  return {
    title: thread.title,
    id: thread.id,
    authenticated: Boolean(user),
    replies: replies.docs.map((reply) => ({
      id: reply.id,
      body: reply.body,
      createdAt: reply.createdAt,
    })),
    page: replies.page ?? 1,
    totalPages: replies.totalPages,
  };
}
