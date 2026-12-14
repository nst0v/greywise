import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { clearMapRewards } from './clear-map-rewards';

const database = new URL(env.DATABASE_URI);
if (
  env.NODE_ENV !== 'test' ||
  env.PAYMENTS_MODE !== 'test' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  !/^\/greywiese_(?:[a-z0-9_]+_test|demo_verify)$/u.test(database.pathname)
)
  throw new Error('Fan map fixtures require a local test database.');

const [action, marker] = z
  .tuple([z.enum(['create', 'delete']), z.uuid()])
  .parse(process.argv.slice(2));
const email = `fan-map-${marker}@journeys.invalid`;
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const now = new Date().toISOString();
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true, badgesInternal: true },
      depth: 0,
      data: {
        ...userFactory('ru', randomInt(10000000, 90000000)),
        email,
        password: z.string().length(32).parse(readFileSync(0, 'utf8')),
        onboardingCompletedAt: now,
        lastSeenAt: now,
      },
    });
  } else {
    const {
      docs: [user],
    } = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
      depth: 0,
      limit: 1,
    });
    if (!user || user.demo || user.email !== email) throw new Error('Unexpected map fixture user.');
    await clearMapRewards(payload, [user.id]);
    await payload.delete({
      collection: 'authAuditLogs',
      overrideAccess: true,
      where: { user: { equals: user.id } },
    });
    await payload.delete({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      context: { badgesInternal: true },
    });
  }
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
