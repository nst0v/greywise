import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';

const adminSchema = z.object({
  artistId: z.number(),
  fanId: z.number(),
  fanNickname: z.string(),
  artistCookie: z.string(),
  badgeCode: z.string(),
});
const ownerSchema = z.object({
  fanId: z.number(),
  fanNickname: z.string(),
  fanToken: z.string(),
  awardId: z.number(),
  title: z.string(),
});
const fixtureSchema = z.union([adminSchema, ownerSchema]);
const action = process.argv[2];
const filename = process.argv[3];
if (!filename || !['create', 'create-owner', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Badge fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create-owner') {
    const catalog = await payload.find({
      collection: 'badges',
      overrideAccess: true,
      locale: 'ru',
      depth: 0,
      limit: 1,
      where: { code: { equals: 'hermes-parcel' }, isActive: { equals: true } },
      select: { title: true },
    });
    const badge = catalog.docs[0];
    if (!badge) throw new Error('Apply the fashion awards migration before running this test.');
    const now = new Date().toISOString();
    const fan = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true, badgesInternal: true },
      data: {
        ...userFactory('ru', randomInt(100_000_000, 900_000_000)),
        onboardingCompletedAt: now,
        lastSeenAt: now,
      },
    });
    const award = await payload.create({
      collection: 'userBadges',
      overrideAccess: true,
      depth: 0,
      data: { user: fan.id, badge: badge.id, awardedAt: now, sourceKey: 'manual' },
    });
    const { token } = await issueSession(payload, fan, false, new Headers());
    const owner = ownerSchema.parse({
      fanId: fan.id,
      fanNickname: fan.nickname,
      fanToken: token,
      awardId: award.id,
      title: badge.title,
    });
    await writeFile(filename, JSON.stringify(owner), { mode: 0o600 });
  } else if (action === 'create') {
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
    const userIds = 'artistId' in fixture ? [fixture.artistId, fixture.fanId] : [fixture.fanId];
    const fan = await payload.findByID({
      collection: 'users',
      id: fixture.fanId,
      overrideAccess: true,
      depth: 0,
    });
    if (fan.nickname !== fixture.fanNickname || !fan.email.endsWith('.invalid') || fan.demo)
      throw new Error('Unexpected non-fixture fan account.');
    for (const collection of [
      'badgeEvents',
      'xpEvents',
      'userBadges',
      'authAuditLogs',
      'notifications',
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { user: { in: userIds } } });
    if ('badgeCode' in fixture)
      await payload.delete({
        collection: 'badges',
        overrideAccess: true,
        where: { code: { equals: fixture.badgeCode } },
      });
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { id: { in: userIds } },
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
