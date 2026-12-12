import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { isEnabled } from '@/config/features';
import { AuthError } from '@/modules/auth/errors';
import { authorizeForumTarget } from '@/modules/forum/interactions';

import { relationId, reportPriority } from './policy';

import type { reportSchema } from './schemas';
import type { ForumWriteContext } from '@/modules/forum/transaction';
import type { z } from 'zod';

export async function createSafetyReport(
  context: ForumWriteContext,
  data: z.infer<typeof reportSchema>,
) {
  const { payload, req, user, db } = context;
  if (data.collection === 'threads' || data.collection === 'posts_forum') {
    if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
    await authorizeForumTarget(context, data.collection, data.id, data.locale);
  } else if (data.collection === 'chatMessages' || data.collection === 'fanQuestions') {
    if (!isEnabled(data.collection === 'chatMessages' ? 'chat' : 'questions'))
      throw new AuthError('forbidden', 404);
    const target = await payload.findByID({
      collection: data.collection,
      id: data.id,
      req,
      overrideAccess: false,
      depth: 0,
      disableErrors: true,
    });
    if (!target || target.deletedAt || target.status !== 'visible')
      throw new AuthError('forbidden', 404);
  } else if (data.collection === 'fanUploads') {
    if (!isEnabled('fanUploads')) throw new AuthError('forbidden', 404);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id: data.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (upload.status !== 'approved' || upload.deletedAt || upload.isAdult)
      throw new AuthError('forbidden', 404);
  } else {
    const target = await payload.findByID({
      collection: 'users',
      id: data.id,
      req,
      overrideAccess: true,
      depth: 0,
      select: { privacy: true, deletedAt: true, anonymizedAt: true, bannedAt: true },
    });
    if (
      target.deletedAt ||
      target.anonymizedAt ||
      target.bannedAt ||
      !target.privacy?.publicProfile
    )
      throw new AuthError('forbidden', 404);
  }
  await db.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${`report:${user.id}:${data.collection}:${data.id}`}))`,
  );
  req.context.safetyMutation = true;
  const previous = await payload.find({
    collection: 'reports',
    req,
    overrideAccess: false,
    depth: 0,
    limit: 1,
    where: {
      reporter: { equals: user.id },
      targetCollection: { equals: data.collection },
      targetId: { equals: data.id },
      status: { in: ['pending', 'reviewing'] },
    },
  });
  if (previous.docs[0]) return { ok: true as const, id: previous.docs[0].id };
  const report = await payload.create({
    collection: 'reports',
    req,
    overrideAccess: false,
    depth: 0,
    data: {
      reporter: user.id,
      targetCollection: data.collection,
      targetId: data.id,
      reason: data.reason,
      details: data.details,
      locale: data.locale,
      status: 'pending',
      priority: reportPriority(data.reason) === 1 ? 'urgent' : 'normal',
      priorityRank: reportPriority(data.reason),
    },
  });
  return { ok: true as const, id: report.id };
}

export async function reportLink(
  context: ForumWriteContext,
  data: {
    url: string;
    reason: z.infer<typeof reportSchema>['reason'];
    details?: string;
    locale: 'ru' | 'uk';
  },
) {
  const { env } = await import('@/lib/env');
  let url: URL;
  try {
    url = new URL(data.url, env.NEXT_PUBLIC_SITE_URL);
  } catch {
    throw new AuthError('validation', 400);
  }
  if (url.origin !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    throw new AuthError('validation', 400);
  const thread = /^\/(?:ru|uk)\/community\/t\/(\d+)(?:-[^/]*)?\/?$/u.exec(url.pathname);
  const upload = /^\/(?:ru|uk)\/fans\/videos\/(\d+)\/?$/u.exec(url.pathname);
  const question = /^\/(?:ru|uk)\/questions\/(\d+)\/?$/u.exec(url.pathname);
  if (question?.[1])
    return createSafetyReport(context, {
      ...data,
      collection: 'fanQuestions',
      id: Number(question[1]),
    });
  const profile = /^\/(?:ru|uk)\/fans\/([^/]+)\/?$/u.exec(url.pathname);
  if (thread?.[1] || upload?.[1])
    return createSafetyReport(context, {
      ...data,
      collection: thread ? 'threads' : 'fanUploads',
      id: Number(thread?.[1] ?? upload?.[1]),
    });
  if (profile?.[1]) {
    let nickname: string;
    try {
      nickname = decodeURIComponent(profile[1]);
    } catch {
      throw new AuthError('validation', 400);
    }
    const found = await context.payload.find({
      collection: 'users',
      req: context.req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { nickname: { equals: nickname } },
      select: { nickname: true },
    });
    if (found.docs[0])
      return createSafetyReport(context, { ...data, collection: 'users', id: found.docs[0].id });
  }
  throw new AuthError('validation', 400);
}
export { relationId };
