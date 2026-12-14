import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';
import { acceptFixtureRules } from './forum-trust';

const action = process.argv[2];
const file = process.argv[3];
const database = new URL(env.DATABASE_URI);
if (
  !file ||
  !['create', 'delete'].includes(action ?? '') ||
  env.NODE_ENV !== 'test' ||
  env.PAYMENTS_MODE !== 'test' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  !['/greywiese_demo_verify', '/greywiese_fan_blog_test', '/greywiese_account_test'].includes(
    database.pathname,
  )
) {
  throw new Error('Chat fixtures require the local verification database.');
}
const schema = z
  .array(
    z.object({
      id: z.number().int().positive(),
      email: z.string().endsWith('.invalid'),
      cookie: z.string(),
    }),
  )
  .length(2);
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const marker = randomInt(10000000, 90000000);
    const users: z.infer<typeof schema> = [];
    for (const role of ['fan', 'moderator'] as const) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        data: {
          ...userFactory(role === 'fan' ? 'ru' : 'uk', marker + users.length, role),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      await acceptFixtureRules(payload, user.id);
      if (role === 'fan') {
        for (const text of [
          'Первый рисунок уже готов',
          'Покажу, когда высохнут краски',
          'Спасибо за тёплые слова',
        ]) {
          await payload.create({
            collection: 'chatMessages',
            overrideAccess: true,
            depth: 0,
            data: {
              text,
              author: user.id,
              status: 'visible',
              language: 'ru',
              isOfficial: false,
              clientKey: crypto.randomUUID(),
            },
          });
        }
      }
      const { cookie } = await issueFixtureSession(payload, user, false, new Headers());
      users.push({ id: user.id, email: user.email, cookie });
    }
    await writeFile(file, JSON.stringify(schema.parse(users)), { mode: 0o600 });
  } else {
    const users = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    for (const { id, email } of users) {
      const user = await payload.findByID({
        collection: 'users',
        id,
        overrideAccess: true,
        depth: 0,
      });
      if (user.email !== email || user.demo)
        throw new Error('Unexpected non-fixture chat account.');
    }
    const ids = users.map((user) => user.id);
    for (const [collection, field] of [
      ['moderationActions', 'moderator'],
      ['reports', 'reporter'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
      ['chatMessages', 'author'],
      ['posts_forum', 'author'],
      ['users', 'id'],
    ] as const) {
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    }
  }
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
