import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';

const schema = z.object({ id: z.number(), cookie: z.string() });
const file = process.argv[3];
const action = process.argv[2];
if (!file || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Text check fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
    });
    await writeFile(file, JSON.stringify({ id: user.id, cookie: '' }), { mode: 0o600 });
    const { cookie } = await issueFixtureSession(payload, user, false, new Headers());
    await writeFile(file, JSON.stringify({ id: user.id, cookie }), { mode: 0o600 });
  } else {
    const fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    await payload.delete({
      collection: 'posts',
      overrideAccess: true,
      trash: true,
      where: { author: { equals: fixture.id } },
    });
    await payload.delete({
      collection: 'authAuditLogs',
      overrideAccess: true,
      where: { user: { equals: fixture.id } },
    });
    await payload.delete({ collection: 'users', overrideAccess: true, id: fixture.id });
  }
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
