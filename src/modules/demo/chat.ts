import 'server-only';

import { env } from '@/lib/env';

import { chatReply } from './fan-posts.ru';
import { assertDemoDatabase } from './guard';
import { demoWriter } from './writer';

import type { Payload } from 'payload';

export async function seedChat(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const existing = await payload.count({ collection: 'chatMessages', overrideAccess: true });
  if (existing.totalDocs) return;
  const fans = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 4,
    sort: 'id',
    where: {
      demo: { equals: true },
      roles: { in: ['fan'] },
      bannedAt: { exists: false },
      deletedAt: { exists: false },
      anonymizedAt: { exists: false },
    },
    select: { nickname: true },
  });
  const [first, second, , third] = fans.docs;
  if (!first || !second || !third) return;
  const writer = demoWriter(payload);
  const now = Date.now();
  function say(author: number, text: string, minutes: number, replyTo?: number) {
    return writer.create('chatMessages', {
      author,
      language: 'ru',
      text,
      replyTo,
      status: 'visible',
      isOfficial: false,
      clientKey: crypto.randomUUID(),
      createdAt: new Date(now - minutes * 60000).toISOString(),
    });
  }
  const question = await say(
    first.id,
    'А какую фотографию из блога вы бы повесили у себя на стене?',
    23,
  );
  await say(third.id, chatReply, 19, question.id);
  await say(
    second.id,
    'Я бы собрала целую стену из маленьких снимков. Уже нашла коробку старых прищепок.',
    14,
  );
  await say(first.id, 'Покажешь, как получится?', 11);
}
