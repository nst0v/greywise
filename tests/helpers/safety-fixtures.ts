import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { forumTransaction } from '@/modules/forum/transaction';
import { createSafetyReport } from '@/modules/safety/report';
import { seedModerationTemplates } from '@/modules/safety/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  threads: z.array(z.number()),
  category: z.number(),
  marker: z.string(),
});
const file = process.argv[3];
const action = process.argv[2];
if (!file || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Safety fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    await seedModerationTemplates(payload);
    const index = randomInt(100_000_000, 900_000_000);
    const users: z.infer<typeof schema>['users'] = [];
    for (const [offset, role] of (['fan', 'fan', 'moderator'] as const).entries()) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory(offset === 1 ? 'uk' : 'ru', index + offset, role),
          createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        },
      });
      users.push({
        id: user.id,
        cookie: (await issueSession(payload, user, false, new Headers())).cookie,
      });
    }
    const marker = `safety-phone-${randomUUID()}`;
    const category = await payload.create({
      collection: 'forumCategories',
      overrideAccess: true,
      data: {
        title: marker,
        slug: marker,
        singleLanguage: true,
        _status: 'published',
        isAdult: false,
        isVipOnly: false,
      },
    });
    const threads: number[] = [];
    const reporter = new Headers({
      cookie: users[1]?.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    });
    for (let offset = 0; offset < 10; offset++) {
      const thread = await payload.create({
        collection: 'threads',
        overrideAccess: true,
        context: { forumModeration: true },
        data: {
          category: category.id,
          author: users[0]?.id ?? 0,
          title: `${marker}-${offset}`,
          body: forumLexicalBody(`Сообщение для проверки ${offset}`),
          markdown: `Сообщение для проверки ${offset}`,
          language: 'ru',
          status: 'visible',
        },
      });
      threads.push(thread.id);
      await forumTransaction(reporter, (context) =>
        createSafetyReport(context, {
          collection: 'threads',
          id: thread.id,
          reason: 'hate',
          details: marker,
          locale: 'uk',
        }),
      );
    }
    await writeFile(
      file,
      JSON.stringify(schema.parse({ users, threads, category: category.id, marker })),
      { mode: 0o600 },
    );
  } else {
    const fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    const ids = fixture.users.map((u) => u.id);
    await payload.delete({
      collection: 'appeals',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    for (const [collection, field] of [
      ['reports', 'reporter'],
      ['moderationActions', 'moderator'],
      ['privateDataViews', 'moderator'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      where: { id: { in: fixture.threads } },
    });
    await payload.delete({
      collection: 'forumCategories',
      id: fixture.category,
      overrideAccess: true,
    });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
