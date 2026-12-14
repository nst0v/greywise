import 'server-only';

import {
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  HeadObjectCommand,
  ListPartsCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { env } from '@/lib/env';
import { getStorage } from '@/lib/s3';
import { AuthError } from '@/modules/auth/errors';
import { forumTransaction } from '@/modules/forum/transaction';

import { completeSchema, initiateSchema, partSchema, partSize, sessionSchema } from './schemas';
import { fanBucket } from './storage';

import type { ForumWriteContext } from '@/modules/forum/transaction';
import type { UploadSession } from '@/payload-types';

export async function assertUploadQuota({ payload, req, user }: ForumWriteContext) {
  const day = await payload.count({
    collection: 'fanUploads',
    req,
    overrideAccess: true,
    where: {
      author: { equals: user.id },
      createdAt: { greater_than: new Date(Date.now() - 86400_000).toISOString() },
    },
  });
  if (day.totalDocs >= 10) throw new AuthError('rateLimit', 429);
  if (Date.now() - Date.parse(user.createdAt) < 7 * 86400_000) {
    const hour = await payload.count({
      collection: 'fanUploads',
      req,
      overrideAccess: true,
      where: {
        author: { equals: user.id },
        createdAt: { greater_than: new Date(Date.now() - 3600_000).toISOString() },
      },
    });
    if (hour.totalDocs >= 3) throw new AuthError('rateLimit', 429);
  }
}
export async function getUploadSession(context: ForumWriteContext, id: number) {
  context.req.context.fanMutation = true;
  const session = await context.payload.findByID({
    collection: 'uploadSessions',
    id,
    req: context.req,
    overrideAccess: false,
    depth: 0,
  });
  const owner = typeof session.owner === 'number' ? session.owner : session.owner.id;
  if (owner !== context.user.id || Date.parse(session.expiresAt) <= Date.now())
    throw new AuthError('expired', 410);
  return session;
}
async function signPart(session: UploadSession, partNumber: number) {
  if (session.completed || partNumber > Math.ceil(session.bytes / partSize))
    throw new AuthError('validation', 400);
  const url = await getSignedUrl(
    getStorage(),
    new UploadPartCommand({
      Bucket: fanBucket(),
      Key: session.key,
      UploadId: session.uploadId,
      PartNumber: partNumber,
      ContentLength: Math.min(partSize, session.bytes - (partNumber - 1) * partSize),
    }),
    { expiresIn: 900 },
  );
  return { partNumber, url };
}
async function describeSession(session: UploadSession) {
  const count = Math.ceil(session.bytes / partSize);
  const result = session.completed
    ? undefined
    : await getStorage().send(
        new ListPartsCommand({ Bucket: fanBucket(), Key: session.key, UploadId: session.uploadId }),
      );
  const uploadedParts = (result?.Parts ?? []).flatMap((part) =>
    part.PartNumber && part.ETag ? [{ partNumber: part.PartNumber, etag: part.ETag }] : [],
  );
  return {
    sessionId: session.id,
    partSize,
    completed: session.completed,
    uploadedParts,
    parts: session.completed
      ? []
      : await Promise.all(Array.from({ length: count }, (_, i) => signPart(session, i + 1))),
  };
}
async function completedObject(session: UploadSession) {
  try {
    const head = await getStorage().send(
      new HeadObjectCommand({ Bucket: fanBucket(), Key: session.key }),
    );
    if (head.ContentLength !== session.bytes) throw new AuthError('validation', 400);
    return true;
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      ['NotFound', 'NoSuchKey'].includes(String(Reflect.get(error, 'name')))
    )
      return false;
    throw error;
  }
}
export async function runMultipart(action: string, input: unknown, headers: Headers) {
  return forumTransaction(headers, async (context) => {
    if (env.S3_READ_ONLY_DIR) throw new AuthError('unavailable', 503);
    const { payload, req, user } = context;
    req.context.fanMutation = true;
    if (action === 'initiate') {
      const parsed = initiateSchema.safeParse(input);
      if (!parsed.success) throw new AuthError('validation', 400);
      await assertUploadQuota(context);
      const active = await payload.count({
        collection: 'uploadSessions',
        req,
        overrideAccess: false,
        where: {
          owner: { equals: user.id },
          completed: { not_equals: true },
          expiresAt: { greater_than: new Date().toISOString() },
        },
      });
      if (active.totalDocs >= 3) throw new AuthError('rateLimit', 429);
      const key = `fans/quarantine/${user.id}/${crypto.randomUUID()}`;
      const upload = await getStorage().send(
        new CreateMultipartUploadCommand({
          Bucket: fanBucket(),
          Key: key,
          ContentType: parsed.data.mimeType,
        }),
      );
      if (!upload.UploadId) throw new AuthError('unavailable', 503);
      const session = await payload.create({
        collection: 'uploadSessions',
        req,
        overrideAccess: false,
        depth: 0,
        data: {
          owner: user.id,
          key,
          uploadId: upload.UploadId,
          ...parsed.data,
          expiresAt: new Date(Date.now() + 86400_000).toISOString(),
          completed: false,
        },
      });
      return describeSession(session);
    }
    const parsed = (
      action === 'complete' ? completeSchema : action === 'part' ? partSchema : sessionSchema
    ).safeParse(input);
    if (!parsed.success) throw new AuthError('validation', 400);
    const session = await getUploadSession(context, parsed.data.sessionId);
    if (
      action === 'part' &&
      'partNumber' in parsed.data &&
      typeof parsed.data.partNumber === 'number'
    )
      return signPart(session, parsed.data.partNumber);
    if (action === 'resume') {
      if (!session.completed && (await completedObject(session))) {
        await payload.update({
          collection: 'uploadSessions',
          id: session.id,
          req,
          overrideAccess: false,
          data: { completed: true },
          depth: 0,
        });
        return describeSession({ ...session, completed: true });
      }
      return describeSession(session);
    }
    if (action !== 'complete' || !('parts' in parsed.data)) throw new AuthError('validation', 400);
    const complete = completeSchema.parse(parsed.data);
    if (!session.completed) {
      const expected = Math.ceil(session.bytes / partSize);
      const ordered = [...complete.parts].sort((a, b) => a.partNumber - b.partNumber);
      if (
        ordered.length !== expected ||
        ordered.some((part, index) => part.partNumber !== index + 1)
      )
        throw new AuthError('validation', 400);
      if (!(await completedObject(session)))
        await getStorage().send(
          new CompleteMultipartUploadCommand({
            Bucket: fanBucket(),
            Key: session.key,
            UploadId: session.uploadId,
            MultipartUpload: {
              Parts: ordered.map((part) => ({ PartNumber: part.partNumber, ETag: part.etag })),
            },
          }),
        );
      const head = await getStorage().send(
        new HeadObjectCommand({ Bucket: fanBucket(), Key: session.key }),
      );
      if (head.ContentLength !== session.bytes) throw new AuthError('validation', 400);
      await payload.update({
        collection: 'uploadSessions',
        id: session.id,
        req,
        overrideAccess: false,
        data: { completed: true },
        depth: 0,
      });
    }
    return { ok: true, sessionId: session.id };
  });
}
