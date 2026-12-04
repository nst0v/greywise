import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { seedForumCategories } from '@/modules/forum/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';
import { acceptFixtureRules, createTrustedForumHistory } from './forum-trust';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), nickname: z.string(), cookie: z.string() })).length(3),
  video: z.object({ id: z.number(), thread: z.number() }),
  marker: z.string(),
});
const filename = process.argv[3];
const action = process.argv[2];
if (!filename || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Forum fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    await seedForumCategories(payload);
    const users: z.infer<typeof fixtureSchema>['users'] = [];
    const index = randomInt(100_000_000, 900_000_000);
    for (let offset = 0; offset < 3; offset += 1) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        data: {
          ...userFactory(
            offset === 1 ? 'uk' : 'ru',
            index + offset,
            offset === 2 ? 'artist' : 'fan',
          ),
          createdAt: new Date(Date.now() - 172800000).toISOString(),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      await acceptFixtureRules(payload, user.id);
      users.push({
        id: user.id,
        nickname: user.nickname,
        cookie: (
          await issueSession(
            payload,
            user,
            false,
            new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin }),
          )
        ).cookie,
      });
    }
    const marker = `forum-e2e-${randomUUID()}`;
    await createTrustedForumHistory(
      payload,
      users.map((user) => user.id),
      marker,
    );
    const artist = await payload.findByID({ collection: 'users', id: users[2]?.id ?? 0, depth: 0 });
    const req = await createLocalReq({ user: artist }, payload);
    const video = await payload.create({
      collection: 'videos',
      req,
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: `Видеовстреча ${marker}`,
        slug: marker,
        provider: 'youtube',
        externalId: 'AbCdEf12345',
        singleLanguage: true,
        _status: 'published',
      },
    });
    const threads = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { linkedCollection: { equals: 'videos' }, linkedId: { equals: video.id } },
    });
    const thread = threads.docs[0];
    if (!thread) throw new Error('Publication did not create its thread.');
    await writeFile(
      filename,
      JSON.stringify(
        fixtureSchema.parse({ users, video: { id: video.id, thread: thread.id }, marker }),
      ),
      { mode: 0o600 },
    );
  } else {
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const ids = fixture.users.map((user) => user.id);
    const threads = await payload.find({
      collection: 'threads',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      where: { or: [{ author: { in: ids } }, { title: { contains: fixture.marker } }] },
    });
    const threadIds = threads.docs.map((thread) => thread.id);
    const posts = await payload.find({
      collection: 'posts_forum',
      overrideAccess: true,
      depth: 0,
      limit: 200,
      where: { thread: { in: threadIds } },
      sort: '-depth',
    });
    await payload.delete({
      collection: 'mentions',
      overrideAccess: true,
      where: { mentionedUser: { in: ids } },
    });
    await payload.delete({
      collection: 'notifications',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'reactions',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'threadSubscriptions',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'postRevisions',
      overrideAccess: true,
      where: { post: { in: posts.docs.map((post) => post.id) } },
    });
    for (const post of posts.docs)
      await payload.delete({ collection: 'posts_forum', id: post.id, overrideAccess: true });
    await payload.delete({ collection: 'videos', id: fixture.video.id, overrideAccess: true });
    for (const thread of threads.docs)
      await payload.delete({ collection: 'threads', id: thread.id, overrideAccess: true });
    await payload.delete({
      collection: 'privateMedia',
      overrideAccess: true,
      where: { owner: { in: ids } },
    });
    await payload.delete({
      collection: 'forumCategories',
      overrideAccess: true,
      where: { slug: { equals: `trust-${fixture.marker}` } },
    });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
