import { spawnSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import Redis from 'ioredis';
import pg from 'pg';

import { env } from '../src/lib/env';

const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  retryStrategy: () => null,
});
redis.on('error', () => undefined);
const storage = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});

async function waitForServices(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt++) {
    const client = new pg.Client({
      connectionString: env.DATABASE_URI,
      connectionTimeoutMillis: 1500,
    });
    try {
      await client.connect();
      await client.query('SELECT 1');
      if (redis.status !== 'ready') await redis.connect();
      await redis.ping();
      await Promise.all(
        [env.S3_BUCKET_MEDIA, env.S3_BUCKET_PRIVATE].map((Bucket) =>
          storage.send(new HeadBucketCommand({ Bucket }), {
            abortSignal: AbortSignal.timeout(2000),
          }),
        ),
      );
      return;
    } catch {
      if (attempt % 10 === 0)
        console.info(
          'Waiting for PostgreSQL, Redis and both storage buckets. Run docker compose up -d.',
        );
      await setTimeout(1000);
    } finally {
      await client.end();
    }
  }
  throw new Error(
    'Local services were not ready in time. Check docker compose ps and docker compose logs.',
  );
}

try {
  await waitForServices();
  for (const command of ['db:migrate', 'db:seed']) {
    const result = spawnSync('pnpm', [command], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
} finally {
  redis.disconnect();
  storage.destroy();
}
