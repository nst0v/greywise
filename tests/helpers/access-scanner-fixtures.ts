import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { scannerRoles } from '../hardening/collection-matrix';

import { issueFixtureSession } from './auth-session';

const schema = z.array(
  z.object({
    role: z.enum(scannerRoles).exclude(['guest']),
    id: z.number(),
    cookie: z.string(),
  }),
);
const file = process.argv[3];
const action = process.argv[2];
if (!file || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected action and file.');
if (
  env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error('Access fixtures require a local test database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const users: z.infer<typeof schema> = [];
    const index = randomInt(100_000_000, 900_000_000);
    await writeFile(file, JSON.stringify(users), { mode: 0o600 });
    for (const [offset, role] of scannerRoles.entries()) {
      if (role === 'guest') continue;
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true, subscriptionEvent: true, demoSeed: true },
        data: {
          ...userFactory('ru', index + offset, role),
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      users.push({ role, id: user.id, cookie: '' });
      await writeFile(file, JSON.stringify(users), { mode: 0o600 });
      users[users.length - 1] = {
        role,
        id: user.id,
        cookie: (await issueFixtureSession(payload, user, false, new Headers())).cookie,
      };
      await writeFile(file, JSON.stringify(users), { mode: 0o600 });
    }
  } else {
    const users = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    for (const user of users) {
      if (
        !(
          await payload.findByID({
            collection: 'users',
            id: user.id,
            depth: 0,
            overrideAccess: true,
          })
        ).email.endsWith('.invalid')
      )
        throw new Error('Refusing to delete a nonsynthetic scanner user.');
      for (const collection of ['authAuditLogs', 'notifications'] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          context: { demoSeed: true },
          where: { user: { equals: user.id } },
        });
      await payload.delete({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { demoSeed: true },
      });
    }
  }
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
