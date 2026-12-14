import 'server-only';

import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';

import { env } from './env';
import { archiveHandler } from './storage-archive';

export const storageConfig = {
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
  ...(env.S3_READ_ONLY_DIR
    ? {
        requestHandler: archiveHandler(env.S3_READ_ONLY_DIR, [
          env.S3_BUCKET_MEDIA,
          env.S3_BUCKET_PRIVATE,
        ]),
      }
    : {}),
};

let client: S3Client | undefined;

export function getStorage(): S3Client {
  client ??= new S3Client({
    maxAttempts: 1,
    requestHandler: { connectionTimeout: 2_000, requestTimeout: 2_000 },
    ...storageConfig,
  });
  return client;
}

export async function checkStorage(): Promise<void> {
  await Promise.all(
    [env.S3_BUCKET_MEDIA, env.S3_BUCKET_PRIVATE].map((bucket) =>
      getStorage().send(new HeadBucketCommand({ Bucket: bucket })),
    ),
  );
}
