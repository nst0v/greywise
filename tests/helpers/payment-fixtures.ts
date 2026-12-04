import { randomInt } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { seedPaymentPlans } from '@/modules/payments/seed';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from './auth-session';

const fixtureSchema = z.object({
  users: z.array(z.object({ id: z.number(), cookie: z.string() })).length(4),
  plans: z.array(z.object({ id: z.number(), code: z.string() })),
  course: z.object({ id: z.number(), tariff: z.string(), slug: z.string() }),
});
const filename = process.argv[3];
const action = process.argv[2];
if (!filename || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected fixture action and file.');
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname) ||
  env.NODE_ENV === 'production' ||
  env.PAYMENTS_DEFAULT_PROVIDER !== 'fake'
)
  throw new Error('Payment fixtures require a local FakeProvider database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    await seedPaymentPlans(payload);
    const users: { id: number; cookie: string }[] = [];
    const index = randomInt(100_000_000, 900_000_000);
    for (let offset = 0; offset < 4; offset += 1) {
      const user = await payload.create({
        collection: 'users',
        overrideAccess: true,
        context: { skipPasswordBreachCheck: true },
        disableVerificationEmail: true,
        data: {
          ...userFactory('ru', index + offset),
          currency: 'EUR',
          onboardingCompletedAt: new Date().toISOString(),
        },
      });
      users.push({
        id: user.id,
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
    const course = await payload.create({
      collection: 'courses',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Пробный курс',
        slug: `payment-course-${index}`,
        singleLanguage: true,
        status: 'available',
        nativeCheckoutEnabled: true,
        _status: 'published',
        tariffs: [
          {
            name: 'Учиться вместе',
            style: 'paper',
            status: 'available',
            prices: [
              { currency: 'EUR', amount: 1200 },
              { currency: 'RUB', amount: 120000 },
              { currency: 'UAH', amount: 60000 },
            ],
          },
        ],
      },
    });
    await payload.update({
      collection: 'courses',
      id: course.id,
      locale: 'uk',
      overrideAccess: true,
      data: {
        title: 'Пробний курс',
        slug: `payment-course-uk-${index}`,
        tariffs: course.tariffs?.map((row) => ({ ...row, name: 'Навчатися разом' })),
      },
    });
    const plans = await payload.find({
      collection: 'plans',
      overrideAccess: true,
      depth: 0,
      limit: 3,
      sort: 'level',
      where: { code: { in: ['fan', 'star', 'legend'] } },
    });
    const fixture = fixtureSchema.parse({
      users,
      plans: plans.docs.map(({ id, code }) => ({ id, code })),
      course: { id: course.id, tariff: course.tariffs?.[0]?.id, slug: course.slug },
    });
    await writeFile(filename, JSON.stringify(fixture), { mode: 0o600 });
  } else {
    const fixture = fixtureSchema.parse(JSON.parse(await readFile(filename, 'utf8')));
    const ids = fixture.users.map((user) => user.id);
    await payload.delete({
      collection: 'courseEnrollments',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'payments',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'subscriptions',
      overrideAccess: true,
      where: { user: { in: ids } },
    });
    await payload.delete({
      collection: 'courses',
      where: { id: { equals: fixture.course.id } },
      overrideAccess: true,
    });
    await payload.delete({ collection: 'users', overrideAccess: true, where: { id: { in: ids } } });
  }
} finally {
  await payload.destroy();
  getRedis().disconnect();
}
