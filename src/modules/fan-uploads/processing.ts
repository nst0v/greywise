import { createHash } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { syncContentThread } from '@/modules/forum/content-threads';
import { ModerationPipeline } from '@/modules/forum/moderation';
import { imageModerator } from '@/modules/moderation/image';
import { relationId } from '@/modules/public-content/sanitize';

import { hashDistance, processFanImage, validFanMagic } from './image';
import { virusScanner } from './scanner';
import { deleteObject, putObject, readObject } from './storage';
import { decodeHeic, processFanVideo } from './video';

import type { FanUpload } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

type Processed = {
  originalKey?: string;
  processedKey?: string;
  posterKey?: string;
  variants?: Record<string, string>;
  blurhash?: string;
  perceptualHash: string;
  durationSec?: number;
};
async function transaction<T>(payload: Payload, run: (req: PayloadRequest) => Promise<T>) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Upload transaction unavailable.');
  try {
    const req = await createLocalReq(
      {
        req: {
          transactionID,
          context: { fanMutation: true, forumMutation: true, contentDiscussion: true },
        },
      },
      payload,
    );
    const result = await run(req);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
async function lock(payload: Payload, req: PayloadRequest, id: number) {
  const transactionID = await req.transactionID;
  const session = transactionID ? payload.db.sessions?.[String(transactionID)] : undefined;
  if (!session) throw new Error('Upload lock unavailable.');
  await (session.db as Pick<PostgresAdapter['drizzle'], 'execute'>).execute(
    sql`SELECT id FROM fan_uploads WHERE id=${id} FOR UPDATE`,
  );
}
async function duplicate(payload: Payload, req: PayloadRequest, upload: FanUpload, hash: string) {
  let page = 1;
  for (;;) {
    const previous = await payload.find({
      collection: 'fanUploads',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 100,
      page,
      where: {
        author: { equals: relationId(upload.author) },
        id: { not_equals: upload.id },
        status: { not_equals: 'rejected' },
        perceptualHash: { exists: true },
      },
      select: { perceptualHash: true },
    });
    if (
      previous.docs.some(
        (row) => row.perceptualHash === hash || hashDistance(row.perceptualHash ?? '', hash) <= 3,
      )
    )
      return true;
    if (!previous.hasNextPage) return false;
    page++;
  }
}
export async function processFanUpload(payload: Payload, uploadId: number, sessionId: number) {
  const upload = await payload.findByID({
    collection: 'fanUploads',
    id: uploadId,
    overrideAccess: true,
    depth: 0,
  });
  if (upload.processingStatus === 'ready' || upload.deletedAt || upload.status === 'rejected')
    return;
  const author = await payload.findByID({
    collection: 'users',
    id: relationId(upload.author) ?? 0,
    overrideAccess: true,
    depth: 0,
  });
  let processed: Processed = {
    perceptualHash: createHash('sha256')
      .update(`${upload.textBody ?? ''}:${upload.externalUrl ?? ''}`)
      .digest('hex'),
  };
  let scan: 'clean' | 'infected' | 'unavailable' = 'clean';
  const stored: string[] = [];
  let failure = 'processingFailed';
  try {
    if (sessionId) {
      const session = await payload.findByID({
        collection: 'uploadSessions',
        id: sessionId,
        overrideAccess: true,
        depth: 0,
      });
      const data = await readObject(
        session.key,
        session.mimeType.startsWith('image/') ? 10 * 1024 * 1024 : 100 * 1024 * 1024,
      );
      if (data.length !== session.bytes || !validFanMagic(data, session.mimeType)) {
        failure = 'invalidFile';
        throw new Error(failure);
      }
      scan = await virusScanner.scan(data);
      if (scan === 'infected') {
        failure = 'unsafeFile';
        throw new Error(failure);
      }
      const prefix = `fans/processed/${upload.id}/${crypto.randomUUID()}`;
      const store = async (suffix: string, bytes: Buffer, mime: string) => {
        const key = `${prefix}/${suffix}`;
        await putObject(key, bytes, mime);
        stored.push(key);
        return key;
      };
      if (upload.kind === 'image') {
        const image = await processFanImage(
          session.mimeType === 'image/heic' || session.mimeType === 'image/heif'
            ? await decodeHeic(data)
            : data,
        );
        const variants: Record<string, string> = {};
        for (const [size, bytes] of Object.entries(image.variants))
          variants[size] = await store(
            `${size}.${size.endsWith('avif') ? 'avif' : 'webp'}`,
            bytes,
            size.endsWith('avif') ? 'image/avif' : 'image/webp',
          );
        processed = {
          originalKey: await store('original.webp', image.original, 'image/webp'),
          processedKey: variants['1600'],
          posterKey: variants['320'],
          variants,
          blurhash: image.blurhash,
          perceptualHash: image.perceptualHash,
        };
      } else {
        const video = await processFanVideo(data, {
          fanCam: upload.source === 'fanCam',
          trimStart: upload.trimStart ?? undefined,
          trimEnd: upload.trimEnd ?? undefined,
        });
        const thumbnail = await processFanImage(video.poster);
        const originalKey = await store('video.mp4', video.video, 'video/mp4');
        const posterKey = await store(
          'poster.webp',
          thumbnail.variants['800'] ?? thumbnail.original,
          'image/webp',
        );
        processed = {
          originalKey,
          processedKey: originalKey,
          posterKey,
          blurhash: thumbnail.blurhash,
          perceptualHash: createHash('sha256').update(video.video).digest('hex'),
          durationSec: video.duration,
        };
      }
    }
    const committed = await transaction(payload, async (req) => {
      // Serialize fingerprints per author so parallel workers cannot publish the same file twice.
      const tx = await req.transactionID;
      const session = tx ? payload.db.sessions?.[String(tx)] : undefined;
      if (!session) throw new Error('Missing transaction.');
      await (session.db as Pick<PostgresAdapter['drizzle'], 'execute'>).execute(
        sql`SELECT id FROM users WHERE id=${author.id} FOR UPDATE`,
      );
      await lock(payload, req, upload.id);
      const current = await payload.findByID({
        collection: 'fanUploads',
        id: upload.id,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (
        current.deletedAt ||
        current.status === 'rejected' ||
        current.processingStatus === 'ready'
      )
        return false;
      if (await duplicate(payload, req, upload, processed.perceptualHash)) {
        failure = 'duplicate';
        throw new Error(failure);
      }
      let moderation;
      try {
        moderation = await ModerationPipeline.check(
          {
            body: `${upload.caption ?? ''}\n${upload.textBody ?? ''}`,
            language: upload.language,
            author,
            exclude: { collection: 'fanUploads', id: upload.id },
          },
          { payload, req },
        );
      } catch {
        failure = 'unsafeFile';
        throw new Error(failure);
      }
      const approved = await payload.count({
        collection: 'fanUploads',
        req,
        overrideAccess: true,
        where: { author: { equals: author.id }, status: { equals: 'approved' } },
      });
      const violations = await payload.count({
        collection: 'moderationActions',
        req,
        overrideAccess: true,
        where: {
          targetUser: { equals: author.id },
          action: { in: ['warn', 'mute', 'ban', 'shadowBan', 'hide', 'delete', 'revokeTrust'] },
        },
      });
      const rejected = await payload.count({
        collection: 'fanUploads',
        req,
        overrideAccess: true,
        where: {
          author: { equals: author.id },
          status: { equals: 'rejected' },
          deletedAt: { exists: false },
        },
      });
      const trusted =
        approved.totalDocs >= 3 &&
        violations.totalDocs === 0 &&
        rejected.totalDocs === 0 &&
        !author.shadowBannedAt &&
        !author.bannedAt;
      const imageVerdict =
        upload.kind === 'text'
          ? 'clear'
          : await imageModerator.check({ collection: 'fanUploads', id: upload.id });
      const status =
        trusted &&
        !author.trustRevokedAt &&
        imageVerdict === 'clear' &&
        scan === 'clean' &&
        moderation.status === 'visible' &&
        !upload.isAdult
          ? 'approved'
          : 'pending';
      await payload.update({
        collection: 'fanUploads',
        id: upload.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          ...processed,
          moderationReasons: moderation.moderationReasons,
          moderationPriority: moderation.moderationPriority,
          moderationFingerprint: moderation.moderationFingerprint,
          processingStatus: 'ready',
          status,
          approvedAt: status === 'approved' ? new Date().toISOString() : undefined,
        },
      });
      if (status === 'approved') {
        await syncContentThread(payload, req, 'fanUploads', upload.id);
        await payload.jobs.queue({
          task: 'fan-upload-notify',
          req,
          overrideAccess: true,
          input: { uploadId: upload.id, kind: 'approved' },
        });
      }
      return true;
    });
    if (!committed) {
      await Promise.all(stored.map((key) => deleteObject(key)));
      return;
    }
    if (upload.originalKey?.startsWith('fans/quarantine/')) await deleteObject(upload.originalKey);
  } catch (error) {
    await Promise.all(stored.map((key) => deleteObject(key)));
    await transaction(payload, async (req) => {
      await lock(payload, req, upload.id);
      const current = await payload.findByID({
        collection: 'fanUploads',
        id: upload.id,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (current.deletedAt || current.processingStatus === 'ready') return;
      await payload.update({
        collection: 'fanUploads',
        id: upload.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          processingStatus: 'failed',
          processingReason: failure,
          status: 'rejected',
          rejectedReason: failure,
        },
      });
      await payload.jobs.queue({
        task: 'fan-upload-notify',
        req,
        overrideAccess: true,
        input: { uploadId: upload.id, kind: 'rejected' },
      });
    });
    if (upload.originalKey?.startsWith('fans/quarantine/')) await deleteObject(upload.originalKey);
    payload.logger.warn({ err: error, uploadId }, 'Fan upload processing failed');
  }
}
export async function cleanupFanUpload(payload: Payload, id: number) {
  const upload = await payload.findByID({
    collection: 'fanUploads',
    id,
    overrideAccess: true,
    depth: 0,
  });
  if (!upload.deletedAt) return;
  const variants =
    upload.variants && typeof upload.variants === 'object' ? Object.values(upload.variants) : [];
  const keys = [upload.originalKey, upload.processedKey, upload.posterKey, ...variants].filter(
    (value): value is string => typeof value === 'string' && value.startsWith('fans/'),
  );
  await Promise.all([...new Set(keys)].map((key) => deleteObject(key)));
}
