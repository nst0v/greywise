import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';
import { acceptFixtureRules } from './forum-trust';
import { assertQuestionCleanup, removeQuestionJobs } from './question-cleanup';

const [action, file] = process.argv.slice(2);
const url = new URL(env.DATABASE_URI);
if (
  !file ||
  (action !== 'create' && action !== 'delete') ||
  env.NODE_ENV !== 'test' ||
  env.PAYMENTS_MODE !== 'test' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
  !['/greywiese_demo_verify', '/greywiese_fan_blog_test'].includes(url.pathname)
)
  throw new Error('Question fixtures require the local verification database.');
const schema = z
  .array(
    z.object({
      id: z.number().int().positive(),
      email: z.string().endsWith('.invalid'),
      cookie: z.string(),
    }),
  )
  .length(3);
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const users: z.infer<typeof schema> = [];
    for (const role of ['fan', 'fan', 'artist'] as const) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        depth: 0,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory('ru', randomInt(10000000, 90000000), role),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      await acceptFixtureRules(payload, user.id);
      if (!users.length)
        for (const [index, body] of [
          'Как дела у кота?',
          'Какие кадры останутся в блоге?',
          'Какой фильтр на фото?',
        ].entries()) {
          const createdAt = new Date(Date.now() - (index + 3) * 86400_000).toISOString();
          await payload.create({
            collection: 'fanQuestions',
            overrideAccess: true,
            depth: 0,
            data: {
              author: user.id,
              requestId: randomUUID(),
              language: 'ru',
              status: 'visible',
              body,
              createdAt,
              moderationApprovedAt: createdAt,
            },
          });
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
      if (user.demo || user.email !== email) throw new Error('Unexpected non-fixture account.');
    }
    const ids = users.map((row) => row.id);
    await removeQuestionJobs(payload, ids);
    for (const [collection, field] of [
      ['pollVotes', 'user'],
      ['questionLikes', 'user'],
      ['questionFollows', 'user'],
      ['questionBookmarks', 'user'],
      ['questionAnswers', 'answeredBy'],
      ['fanQuestions', 'author'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
      ['users', 'id'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    await assertQuestionCleanup(payload, ids);
  }
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
