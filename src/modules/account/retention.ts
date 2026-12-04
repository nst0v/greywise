import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { portal } from '@/config/portal';

import { anonymizeAccount } from './lifecycle';

import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';

export const retentionCutoff = (days: number, now: number) =>
  new Date(now - days * 86_400_000).toISOString();

export async function maintainRetention(payload: Payload, now = Date.now()) {
  const pendingBefore = retentionCutoff(portal.retention.pendingUploadDays, now);
  const uploads = await payload.find({
    collection: 'fanUploads',
    overrideAccess: true,
    depth: 0,
    limit: 50,
    sort: 'id',
    where: {
      status: { equals: 'pending' },
      createdAt: { less_than: pendingBefore },
      deletedAt: { exists: false },
    },
    select: { createdAt: true },
  });
  for (const upload of uploads.docs) {
    const transactionID = await payload.db.beginTransaction();
    if (transactionID == null) throw new Error('Retention transaction unavailable');
    try {
      const session = payload.db.sessions?.[String(transactionID)];
      if (!session) throw new Error('Retention transaction unavailable');
      const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
      await db.execute(sql`SELECT id FROM fan_uploads WHERE id=${upload.id} FOR UPDATE`);
      const req = await createLocalReq(
        { req: { transactionID, context: { fanMutation: true } } },
        payload,
      );
      const current = await payload.findByID({
        collection: 'fanUploads',
        id: upload.id,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (current.status === 'pending' && !current.deletedAt && current.createdAt < pendingBefore) {
        await payload.update({
          collection: 'fanUploads',
          id: upload.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: { deletedAt: new Date(now).toISOString(), caption: '', textBody: '' },
        });
        await payload.jobs.queue({
          task: 'fan-upload-cleanup',
          req,
          overrideAccess: true,
          input: { uploadId: upload.id },
        });
      }
      await payload.db.commitTransaction(transactionID);
    } catch (error) {
      await payload.db.rollbackTransaction(transactionID);
      throw error;
    }
  }
  const deleted = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 50,
    sort: 'id',
    where: {
      deletedAt: { less_than_equal: retentionCutoff(portal.deletionGraceDays, now) },
      anonymizedAt: { exists: false },
    },
    select: { deletedAt: true },
  });
  for (const user of deleted.docs)
    if (user.deletedAt)
      await anonymizeAccount(payload, { userId: user.id, deletedAt: user.deletedAt }, now);
  await payload.db.drizzle.execute(sql`
    UPDATE webhook_events SET payload='{}'::jsonb
    WHERE created_at < ${retentionCutoff(portal.retention.webhookPayloadDays, now)}
      AND payload <> '{}'::jsonb
  `);
}
