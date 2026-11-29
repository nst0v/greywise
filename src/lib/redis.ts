import 'server-only';

import Redis from 'ioredis';

import { env } from './env';
import { logger } from './logger';

let client: Redis | undefined;
let connection: Promise<void> | undefined;

export function getRedis(): Redis {
  if (!client) {
    client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 2_000,
      commandTimeout: 2_000,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
      enableOfflineQueue: false,
    });
    client.on('error', () => {
      logger.warn({ dependency: 'redis' }, 'Dependency connection failed');
    });
  }
  return client;
}

export async function pingRedis(): Promise<void> {
  const redis = await getReadyRedis();
  if ((await redis.ping()) !== 'PONG') {
    throw new Error('Redis health probe failed');
  }
}

export async function getReadyRedis(): Promise<Redis> {
  const redis = getRedis();
  if (redis.status !== 'ready') {
    connection ??= redis.connect().finally(() => {
      connection = undefined;
    });
    await connection;
  }
  return redis;
}
