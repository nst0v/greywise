import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError } from '@/modules/auth/errors';
import { requireUser } from '@/modules/auth/guards';
import { syncContentThread } from '@/modules/forum/content-threads';
import { runForumAction } from '@/modules/forum/mutations';
import { reply } from '@/modules/forum/posts';
import { forumTransaction } from '@/modules/forum/transaction';
import { getSitePolicy } from '@/modules/settings/runtime';

import { ensureDiscussion, authorizeThread } from './discussion';
import { contentActionSchemas } from './schema';
import { postHearts } from './state';

import type { Locale } from '@/i18n/config';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import type { z } from 'zod';

type Action = keyof typeof contentActionSchemas;
type ContentActionResult = {
  ok: true;
  active?: boolean;
  count?: number;
  pending?: boolean;
  url?: string;
};
export async function assertContentAccess(
  payload: Payload,
  req: PayloadRequest,
  collection: 'videos' | 'events' | 'posts' | 'news' | 'galleryItems' | 'courses' | 'threads',
  id: number,
  locale: Locale,
) {
  const feature = (
    {
      videos: 'watch',
      events: 'events',
      posts: 'blog',
      news: 'blog',
      galleryItems: 'fanUploads',
      courses: 'courses',
      threads: 'forum',
    } as const
  )[collection];
  const policy = await getSitePolicy();
  if (
    policy.maintenanceMode ||
    !isEnabled(feature) ||
    !policy.features[feature] ||
    (feature === 'fanUploads' && !policy.features.fans)
  )
    throw new AuthError('forbidden', 404);
  if (collection === 'threads') return authorizeThread(payload, req, id, locale);
  const doc = await payload.findByID({
    collection,
    id,
    req,
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    depth: 0,
  });
  if (doc._status !== 'published') throw new AuthError('forbidden', 404);
  if (collection === 'galleryItems' && 'album' in doc) {
    const album = typeof doc.album === 'number' ? doc.album : doc.album.id;
    await payload.findByID({
      collection: 'galleryAlbums',
      id: album,
      req,
      overrideAccess: false,
      depth: 0,
    });
  }
  return doc;
}

export async function runContentAction<A extends Action>(
  action: A,
  input: unknown,
  headers: Headers,
): Promise<ContentActionResult> {
  const parsed = contentActionSchemas[action].safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  if (action === 'comment' || action === 'discuss') {
    const policy = await getSitePolicy();
    if (policy.maintenanceMode || !policy.features.forum) throw new AuthError('forbidden', 404);
  }
  if (action === 'waitlist')
    return joinWaitlist(parsed.data as z.infer<typeof contentActionSchemas.waitlist>, headers);
  if (action === 'comment') {
    const data = parsed.data as z.infer<typeof contentActionSchemas.comment>;
    if (data.collection === 'posts') {
      if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
      return forumTransaction(headers, async (context) => {
        const { payload, req } = context;
        await assertContentAccess(payload, req, 'posts', data.id, data.locale);
        const thread = await syncContentThread(payload, req, 'posts', data.id);
        if (!thread) throw new AuthError('forbidden', 404);
        return reply(context, {
          thread: thread.id,
          body: data.body,
          locale: data.locale,
          images: [],
        });
      });
    }
    await runForumAction(
      'reply',
      { thread: data.id, body: data.body, locale: data.locale },
      headers,
    );
    return { ok: true };
  }
  const { payload, user } = await requireUser(headers);
  const tx = await payload.db.beginTransaction();
  if (tx === null) throw new AuthError('unavailable', 503);
  try {
    const session = payload.db.sessions?.[String(tx)];
    if (!session) throw new AuthError('unavailable', 503);
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    // Serialize writes by this user while letting another first comment
    // reference the same user as the author of the new linked thread.
    await db.execute(sql`SELECT id FROM users WHERE id=${user.id} FOR NO KEY UPDATE`);
    const req = await createLocalReq(
      {
        user,
        req: {
          headers,
          transactionID: tx,
          context: { contentMutation: true, contentDiscussion: true },
        },
      },
      payload,
    );
    const data = parsed.data;
    const target = await assertContentAccess(payload, req, data.collection, data.id, data.locale);
    let result: ContentActionResult;
    if (action === 'discuss') {
      const details = data as z.infer<typeof contentActionSchemas.discuss>;
      result = {
        ok: true,
        url: await ensureDiscussion(payload, req, details.collection, target, details.locale),
      };
    } else if (action === 'attendance') {
      if ('status' in target && (target.status === 'canceled' || target.status === 'completed'))
        throw new AuthError('validation', 400);
      const rows = await payload.find({
        collection: 'eventAttendance',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: {
          and: [
            { user: { equals: user.id } },
            { event: { equals: data.id } },
            { type: { equals: 'going' } },
          ],
        },
      });
      const existing = rows.docs[0];
      const next = 'active' in data && data.active !== undefined ? data.active : !existing;
      if (next && !existing)
        await payload.create({
          collection: 'eventAttendance',
          req,
          overrideAccess: false,
          depth: 0,
          data: { user: user.id, event: data.id, type: 'going' },
        });
      if (!next && existing)
        await payload.delete({
          collection: 'eventAttendance',
          id: existing.id,
          req,
          overrideAccess: false,
        });
      const event = await payload.findByID({
        collection: 'events',
        id: data.id,
        req,
        overrideAccess: false,
        depth: 0,
        select: { goingCount: true },
      });
      result = { ok: true, active: next, count: event.goingCount ?? 0 };
    } else if (action === 'favorite') {
      if (data.collection !== 'posts' && data.collection !== 'galleryItems')
        throw new AuthError('validation', 400);
      const rows = await payload.find({
        collection: 'favorites',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: {
          and: [
            { user: { equals: user.id } },
            { targetCollection: { equals: data.collection } },
            { targetId: { equals: data.id } },
          ],
        },
      });
      const existing = rows.docs[0];
      const next = 'active' in data && data.active !== undefined ? data.active : !existing;
      if (next && !existing)
        await payload.create({
          collection: 'favorites',
          req,
          overrideAccess: false,
          depth: 0,
          data: { user: user.id, targetCollection: data.collection, targetId: data.id },
        });
      if (!next && existing)
        await payload.delete({
          collection: 'favorites',
          id: existing.id,
          req,
          overrideAccess: false,
        });
      result = { ok: true, active: next };
    } else {
      const details = data as z.infer<typeof contentActionSchemas.reaction>;
      const rows = await payload.find({
        collection: 'reactions',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: {
          and: [
            { user: { equals: user.id } },
            { targetCollection: { equals: data.collection } },
            { targetId: { equals: data.id } },
            { type: { equals: details.type } },
          ],
        },
      });
      const existing = rows.docs[0];
      const next = details.active ?? !existing;
      if (next && !existing)
        await payload.create({
          collection: 'reactions',
          req,
          overrideAccess: false,
          depth: 0,
          data: {
            user: user.id,
            targetCollection: details.collection,
            targetId: details.id,
            type: details.type,
          },
        });
      if (!next && existing)
        await payload.delete({
          collection: 'reactions',
          id: existing.id,
          req,
          overrideAccess: false,
        });
      result =
        details.collection === 'posts' && details.type === 'heart'
          ? { ok: true, ...(await postHearts(db, details.id, user.id)) }
          : { ok: true, active: next };
    }
    await payload.db.commitTransaction(tx);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(tx);
    throw error;
  }
}
async function joinWaitlist(data: z.infer<typeof contentActionSchemas.waitlist>, headers: Headers) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const req = await createLocalReq({ user: user ?? undefined, req: { headers } }, payload);
  const course = await assertContentAccess(payload, req, 'courses', data.id, data.locale);
  if (!('status' in course) || course.status === 'available')
    throw new AuthError('validation', 400);
  // Administrative mailbox writes follow public validation; no waitlist identity is exposed.
  const found = await payload.find({
    collection: 'courseWaitlist',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { and: [{ course: { equals: data.id } }, { email: { equals: data.email } }] },
  });
  if (!found.totalDocs)
    try {
      await payload.create({
        collection: 'courseWaitlist',
        overrideAccess: true,
        depth: 0,
        data: {
          course: data.id,
          email: data.email,
          locale: data.locale,
          ...(user ? { userId: user.id } : {}),
        },
      });
    } catch (error) {
      const retry = await payload.count({
        collection: 'courseWaitlist',
        overrideAccess: true,
        where: { and: [{ course: { equals: data.id } }, { email: { equals: data.email } }] },
      });
      if (!retry.totalDocs) throw error;
    }
  return { ok: true as const, active: true };
}
