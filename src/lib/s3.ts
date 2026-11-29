import 'server-only';

import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';

import { env } from './env';

let client: S3Client | undefined;

export function getStorage(): S3Client {
  client ??= new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    maxAttempts: 1,
    requestHandler: { connectionTimeout: 2_000, requestTimeout: 2_000 },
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
