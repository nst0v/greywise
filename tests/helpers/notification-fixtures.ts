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
  fanId: z.number(),
  artistId: z.number(),
  fanCookie: z.string(),
  artistCookie: z.string(),
  groupKey: z.string(),
});
const action = process.argv[2];
const filename = process.argv[3];
if (!filename || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Notification fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const users = [];
    for (const role of ['fan', 'artist'] as const)
      users.push(
        await payload.create({
          collection: 'users',
          overrideAccess: true,
          disableVerificationEmail: true,
          context: { skipPasswordBreachCheck: true },
          data: {
            ...userFactory('uk', randomInt(100_000_000, 900_000_000), role),
            onboardingCompletedAt: new Date().toISOString(),
          },
        }),
      );
    const fan = users[0];
    const artist = users[1];
    if (!fan || !artist) throw new Error('Missing fixture users');
    const groupKey = `notification-e2e:${randomUUID()}`;
    for (let index = 0; index < 2; index++)
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        data: {
          user: fan.id,
          type: 'reply',
          groupKey,
          payload: {
            channels: ['inApp'],
            localized: {
              ru: { title: 'Есть новый ответ', body: 'Загляни в разговор.' },
              uk: { title: 'Тобі відповіли', body: 'Розмова чекає на тебе.' },
            },
          },
        },
      });
    await payload.create({
      collection: 'notifications',
      overrideAccess: true,
      data: { user: artist.id, type: 'mention', payload: { channels: ['inApp'] } },
    });
    const headers = new Headers({ origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin });
    await writeFile(
      filename,
      JSON.stringify({
        fanId: fan.id,
        artistId: artist.id,
        fanCookie: (await issueSession(payload, fan, false, headers)).cookie,
        artistCookie: (await issueSession(payload, artist, false, headers)).cookie,
        groupKey,
      }),
      { mode: 0o600 },
    );
  } else {
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const ids = [fixture.fanId, fixture.artistId];
    await payload.delete({
      collection: 'notificationDeliveries',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    for (const collection of [
      'notifications',
      'notificationPrefs',
      'telegramLinks',
      'authAuditLogs',
      'badgeEvents',
      'xpEvents',
      'userBadges',
    ] as const)
      await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE input->>'userId' IN (${String(fixture.fanId)},${String(fixture.artistId)})`,
    );
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
