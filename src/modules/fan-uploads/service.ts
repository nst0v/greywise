import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { isStaff } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { syncContentThread } from '@/modules/forum/content-threads';
import { forumTransaction } from '@/modules/forum/transaction';

import { assertUploadQuota, getUploadSession } from './multipart';
import { detailSchema, moderateSchema, submitSchema } from './schemas';

export async function submitFanUpload(input: unknown, headers: Headers) {
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async (context) => {
    const { payload, req, user } = context;
    req.context.fanMutation = true;
    await assertUploadQuota(context);
    if (user.mutedUntil && Date.parse(user.mutedUntil) > Date.now())
      throw new AuthError('forbidden', 403);
    const data = parsed.data;
    const session = data.sessionId ? await getUploadSession(context, data.sessionId) : undefined;
    if (session && (!session.completed || session.fanUpload))
      throw new AuthError('validation', 400);
    if (session && !session.mimeType.startsWith(`${data.kind}/`))
      throw new AuthError('validation', 400);
    if (data.linkedEvent)
      await payload.findByID({
        collection: 'events',
        id: data.linkedEvent,
        req,
        overrideAccess: false,
        depth: 0,
      });
    if (data.linkedTrack)
      await payload.findByID({
        collection: 'tracks',
        id: data.linkedTrack,
        req,
        overrideAccess: false,
        depth: 0,
      });
    if (data.contest) {
      const contest = await payload.findByID({
        collection: 'contests',
        id: data.contest,
        req,
        overrideAccess: false,
        depth: 0,
      });
      if (
        !['active', 'submissions'].includes(contest.status) ||
        Date.parse(contest.startsAt) > Date.now() ||
        Date.parse(contest.endsAt) <= Date.now()
      )
        throw new AuthError('validation', 400);
    }
    const { sessionId: _, ...metadata } = data;
    const upload = await payload.create({
      collection: 'fanUploads',
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        ...metadata,
        kind: data.kind === 'link' ? 'video' : data.kind,
        author: user.id,
        city: data.cityOptIn ? data.city : undefined,
        status: 'pending',
        processingStatus: 'queued',
        ...(session ? { originalKey: session.key } : {}),
        tags: [...new Set(data.tags)],
      },
    });
    if (session)
      await payload.update({
        collection: 'uploadSessions',
        id: session.id,
        req,
        overrideAccess: false,
        depth: 0,
        data: { fanUpload: upload.id },
      });
    await payload.jobs.queue({
      task: 'fan-upload-process',
      req,
      overrideAccess: true,
      input: { uploadId: upload.id, sessionId: session?.id ?? 0 },
    });
    return { ok: true, id: upload.id, status: 'pending' as const };
  });
}
export async function moderateFanUpload(input: unknown, headers: Headers) {
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    if (!isStaff(user)) throw new AuthError('forbidden', 403);
    req.context.fanMutation = true;
    await db.execute(sql`SELECT id FROM fan_uploads WHERE id=${parsed.data.id} FOR UPDATE`);
    const current = await payload.findByID({
      collection: 'fanUploads',
      id: parsed.data.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (
      parsed.data.status === 'approved' &&
      (current.processingStatus !== 'ready' || current.isAdult)
    )
      throw new AuthError('validation', 400);
    await payload.update({
      collection: 'fanUploads',
      id: current.id,
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        status: parsed.data.status,
        rejectedReason: parsed.data.status === 'rejected' ? parsed.data.reason : null,
        approvedAt: parsed.data.status === 'approved' ? new Date().toISOString() : null,
      },
    });
    await syncContentThread(payload, req, 'fanUploads', current.id);
    await payload.jobs.queue({
      task: 'fan-upload-notify',
      req,
      overrideAccess: true,
      input: { uploadId: current.id, kind: parsed.data.status },
    });
    return { ok: true };
  });
}
export async function deleteFanUpload(input: unknown, headers: Headers) {
  const parsed = detailSchema.pick({ id: true }).safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    req.context.fanMutation = true;
    await db.execute(sql`SELECT id FROM fan_uploads WHERE id=${parsed.data.id} FOR UPDATE`);
    const upload = await payload.findByID({
      collection: 'fanUploads',
      id: parsed.data.id,
      req,
      overrideAccess: false,
      depth: 0,
    });
    const author = typeof upload.author === 'number' ? upload.author : upload.author.id;
    if (author !== user.id && !isStaff(user)) throw new AuthError('forbidden', 403);
    await payload.update({
      collection: 'fanUploads',
      id: upload.id,
      req,
      overrideAccess: false,
      data: {
        status: 'rejected',
        deletedAt: new Date().toISOString(),
        caption: '',
        textBody: null,
        city: null,
        cityOptIn: false,
        rejectedReason: null,
      },
      depth: 0,
    });
    await syncContentThread(payload, req, 'fanUploads', upload.id, true);
    // Keep the quota tombstone and contest references; the cleanup job removes private objects.
    await payload.jobs.queue({
      task: 'fan-upload-cleanup',
      req,
      overrideAccess: true,
      input: { uploadId: upload.id },
    });
    return { ok: true };
  });
}
