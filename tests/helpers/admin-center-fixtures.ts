import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  upload: z.number(),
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
  throw new Error('Admin fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const index = randomInt(100_000_000, 900_000_000);
    const users: z.infer<typeof schema>['users'] = [];
    const marker = `admin-phone-${randomUUID()}`;
    const record = async (upload = 0) =>
      writeFile(file, JSON.stringify(schema.parse({ users, upload, marker })), { mode: 0o600 });
    await record();
    for (const [offset, role] of (['artist', 'moderator', 'admin', 'fan'] as const).entries()) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: userFactory('ru', index + offset, role),
      });
      users.push({ id: user.id, cookie: '' });
      await record();
      users[users.length - 1] = {
        id: user.id,
        cookie: (await issueFixtureSession(payload, user, false, new Headers())).cookie,
      };
      await record();
    }
    const upload = await payload.create({
      collection: 'fanUploads',
      overrideAccess: true,
      context: { forumModeration: true },
      data: {
        author: users[3]?.id ?? 0,
        kind: 'text',
        source: 'upload',
        caption: marker,
        textBody: 'Слова для тихого вечера.',
        rightsConfirmed: true,
        language: 'ru',
        status: 'pending',
        moderationPriority: 1,
        createdAt: '2020-01-01T00:00:00Z',
      },
    });
    await writeFile(file, JSON.stringify(schema.parse({ users, upload: upload.id, marker })), {
      mode: 0o600,
    });
  } else {
    const fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    const ids = fixture.users.map((user) => user.id);
    await payload.delete({
      collection: 'posts',
      overrideAccess: true,
      where: { author: { in: ids } },
    });
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      context: { forumMutation: true },
      where: { author: { in: ids } },
    });
    if (fixture.upload)
      await payload.delete({ collection: 'fanUploads', overrideAccess: true, id: fixture.upload });
    for (const [collection, field] of [
      ['moderationActions', 'moderator'],
      ['privateDataViews', 'moderator'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
} finally {
  process.stderr.write('Admin fixture: closing Redis and Payload.\n');
  getRedis().disconnect();
  await payload.destroy();
  process.stderr.write('Admin fixture: cleanup completed.\n');
}
