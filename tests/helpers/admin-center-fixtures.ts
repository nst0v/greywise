import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { demoWriter } from '@/modules/demo/writer';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';

const schema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })),
  upload: z.number(),
  poll: z.number().optional(),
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
    const marker = String(index);
    const record = async (upload = 0, poll?: number) =>
      writeFile(file, JSON.stringify(schema.parse({ users, upload, marker, poll })), {
        mode: 0o600,
      });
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
        processingStatus: 'ready',
        moderationPriority: 1,
        createdAt: '2020-01-01T00:00:00Z',
      },
    });
    await record(upload.id);
    const poll = await demoWriter(payload).bilingual('polls', (locale) => ({
      title:
        locale === 'ru'
          ? `Какие кадры показать? № ${marker}`
          : `Які світлини показати? № ${marker}`,
      options: (locale === 'ru' ? ['Из студии', 'Из отпуска'] : ['Зі студії', 'З відпустки']).map(
        (label) => ({ label }),
      ),
      publishedAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 3600000).toISOString(),
    }));
    await record(upload.id, poll.id);
  } else {
    const fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    const ids = fixture.users.map((user) => user.id);
    if (!ids.length) throw new Error('Empty fixture user list.');
    const synthetic = await payload.find({
      collection: 'users',
      overrideAccess: true,
      depth: 0,
      limit: ids.length,
      where: { id: { in: ids } },
      select: { email: true, demo: true },
    });
    if (
      synthetic.totalDocs !== ids.length ||
      synthetic.docs.some((user) => user.demo || !user.email.endsWith('@greywiese.invalid'))
    )
      throw new Error('Unexpected non-fixture account.');
    if (fixture.poll) {
      const created = await payload.findByID({
        collection: 'polls',
        id: fixture.poll,
        locale: 'ru',
        overrideAccess: true,
        depth: 0,
      });
      if (!created.demo || !created.title.endsWith(fixture.marker))
        throw new Error('Unexpected non-fixture poll.');
      await payload.delete({
        collection: 'pollVotes',
        overrideAccess: true,
        where: { poll: { equals: fixture.poll } },
      });
      await payload.delete({
        collection: 'polls',
        id: fixture.poll,
        overrideAccess: true,
        trash: true,
      });
    }
    await payload.delete({
      collection: 'posts',
      overrideAccess: true,
      trash: true,
      where: { author: { in: ids } },
    });
    await payload.delete({
      collection: 'threads',
      overrideAccess: true,
      context: { forumMutation: true },
      where: { author: { in: ids } },
    });
    if (fixture.upload) {
      const upload = await payload.findByID({
        collection: 'fanUploads',
        id: fixture.upload,
        overrideAccess: true,
        depth: 0,
      });
      if (
        upload.caption !== fixture.marker ||
        typeof upload.author !== 'number' ||
        !ids.includes(upload.author)
      )
        throw new Error('Unexpected non-fixture upload.');
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE task_slug='fan-upload-notify' AND input->>'uploadId'=${String(fixture.upload)}`,
      );
      await payload.delete({ collection: 'fanUploads', overrideAccess: true, id: fixture.upload });
    }
    for (const [collection, field] of [
      ['moderationActions', 'moderator'],
      ['privateDataViews', 'moderator'],
      ['notifications', 'user'],
      ['authAuditLogs', 'user'],
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { [field]: { in: ids } } });
    const remaining = await Promise.all([
      payload.count({
        collection: 'posts',
        overrideAccess: true,
        trash: true,
        where: { author: { in: ids } },
      }),
      payload.count({
        collection: 'polls',
        overrideAccess: true,
        trash: true,
        where: { id: { equals: fixture.poll ?? 0 } },
      }),
      payload.count({
        collection: 'pollVotes',
        overrideAccess: true,
        where: { user: { in: ids } },
      }),
      payload.count({
        collection: 'fanUploads',
        overrideAccess: true,
        trash: true,
        where: { author: { in: ids } },
      }),
    ]);
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
    const accounts = await payload.count({
      collection: 'users',
      overrideAccess: true,
      trash: true,
      where: { id: { in: ids } },
    });
    if (accounts.totalDocs || remaining.some((result) => result.totalDocs > 0))
      throw new Error('Admin fixture cleanup incomplete.');
  }
} finally {
  process.stderr.write('Admin fixture: closing Redis and Payload.\n');
  getRedis().disconnect();
  await payload.destroy();
  process.stderr.write('Admin fixture: cleanup completed.\n');
}
