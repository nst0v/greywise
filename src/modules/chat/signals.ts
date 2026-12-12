import 'server-only';

import { createHash } from 'node:crypto';

import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { getReadyRedis } from '@/lib/redis';

import type Redis from 'ioredis';

const database = createHash('sha256').update(env.DATABASE_URI).digest('hex').slice(0, 20);
export const chatChannel = `chat:${database}`;

// A subscriber connection belongs to the server process, never to an individual
// reader. Redis carries no audience-specific data or message identifiers.
const listeners = new Set<() => void>();
let subscriber: Redis | undefined;
let batch: ReturnType<typeof setTimeout> | undefined;
function changed() {
  if (batch) return;
  batch = setTimeout(() => {
    batch = undefined;
    for (const listener of listeners) listener();
  }, 300);
}
export function subscribeToChat(listener: () => void) {
  listeners.add(listener);
  if (!subscriber) {
    void getReadyRedis()
      .then((redis) => {
        if (subscriber || !listeners.size) return;
        const connection = redis.duplicate({
          lazyConnect: true,
          retryStrategy: (n) => Math.min(5000, n * 500),
        });
        subscriber = connection;
        connection.on('error', () => logger.warn('Chat subscription interrupted'));
        connection.on('message', changed);
        void connection
          .connect()
          .then(() => connection.subscribe(chatChannel))
          .catch(() => {
            connection.disconnect();
            if (subscriber === connection) subscriber = undefined;
          });
      })
      .catch(() => logger.warn('Chat updates temporarily use polling'));
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      subscriber?.disconnect();
      subscriber = undefined;
    }
  };
}

// A lost wake-up must never turn a committed send into an error. Reconnecting
// readers always fetch the permitted history again, including deletions.
export async function signalChatChange() {
  changed();
  try {
    await (await getReadyRedis()).publish(chatChannel, 'change');
  } catch {
    logger.warn('Chat updates temporarily use polling');
  }
}
