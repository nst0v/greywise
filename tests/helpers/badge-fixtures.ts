import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';

const fixtureSchema = z.object({
  artistId: z.number(),
  fanId: z.number(),
  fanNickname: z.string(),
  artistCookie: z.string(),
  badgeCode: z.string(),
});
const action = process.argv[2];
const filename = process.argv[3];
if (!filename || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Badge fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const artist = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
    });
    const fan = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('ru', randomInt(100_000_000, 900_000_000)),
    });
    const artistCookie = (
      await issueSession(
        payload,
        artist,
        false,
        new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin }),
      )
    ).cookie;
    await writeFile(
      filename,
      JSON.stringify({
        artistId: artist.id,
        fanId: fan.id,
        fanNickname: fan.nickname,
        artistCookie,
        badgeCode: `phone-award-${randomUUID()}`,
      }),
      { mode: 0o600 },
    );
  } else {
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const userIds = [fixture.artistId, fixture.fanId];
    for (const collection of [
      'badgeEvents',
      'xpEvents',
      'userBadges',
      'authAuditLogs',
      'notifications',
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { user: { in: userIds } } });
    await payload.delete({
      collection: 'badges',
      overrideAccess: true,
      where: { code: { equals: fixture.badgeCode } },
    });
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { id: { in: [fixture.artistId, fixture.fanId] } },
    });
    for (const id of userIds)
      await payload.db.drizzle
        .execute(sql`DELETE FROM payload_jobs WHERE task_slug::text LIKE 'badge-%'
        AND ((input->>'collection'='users' AND input->>'recordId'=${String(id)}) OR input->'event'->>'userId'=${String(id)})`);
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
