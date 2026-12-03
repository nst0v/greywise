import { AbortMultipartUploadCommand } from '@aws-sdk/client-s3';

import { getStorage } from '@/lib/s3';

import { deleteObject, fanBucket } from './storage';

import type { Payload } from 'payload';

export async function expireUploadSessions(payload: Payload) {
  const expired = await payload.find({
    collection: 'uploadSessions',
    overrideAccess: true,
    depth: 0,
    limit: 50,
    sort: 'expiresAt',
    where: { expiresAt: { less_than: new Date().toISOString() }, fanUpload: { exists: false } },
  });
  for (const session of expired.docs) {
    if (!session.completed)
      try {
        await getStorage().send(
          new AbortMultipartUploadCommand({
            Bucket: fanBucket(),
            Key: session.key,
            UploadId: session.uploadId,
          }),
        );
      } catch (error) {
        if (!error || typeof error !== 'object' || Reflect.get(error, 'name') !== 'NoSuchUpload')
          throw error;
      }
    await deleteObject(session.key);
    await payload.delete({ collection: 'uploadSessions', id: session.id, overrideAccess: true });
  }
}
