import { randomInt, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession } from './auth-session';

const schema = z.object({
  email: z.email(),
  queue: z.string().startsWith('hardening-job-review-'),
  marker: z.string().startsWith('hardening-failure-'),
  userId: z.number().optional(),
  jobId: z.number().optional(),
  cookie: z.string().optional(),
});
const [action, file] = process.argv.slice(2);
if (!file || !['create', 'delete'].includes(action ?? ''))
  throw new Error('Expected action and file.');
if (
  env.NODE_ENV === 'production' ||
  env.PAYLOAD_JOBS_AUTORUN ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
)
  throw new Error(
    'Job review fixtures require a local test database with automatic jobs disabled.',
  );
if (
  new URL(env.DATABASE_URI).pathname !== '/greywiese_demo_verify' ||
  new URL(env.DATABASE_URI).search
)
  throw new Error('Job review fixtures only use the disposable verification database.');
const payload = await getPayloadClient();
try {
  if (action === 'create') {
    const key = randomUUID();
    const fixture: z.infer<typeof schema> = {
      email: `hardening-jobs-${key}@greywiese.invalid`,
      queue: `hardening-job-review-${key}`,
      marker: `hardening-failure-${key}`,
    };
    const save = () => writeFile(file, JSON.stringify(fixture), { mode: 0o600 });
    await save();
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true, demoSeed: true },
      data: {
        ...userFactory('ru', randomInt(100_000_000, 900_000_000), 'artist'),
        email: fixture.email,
        onboardingCompletedAt: new Date().toISOString(),
      },
    });
    fixture.userId = user.id;
    await save();
    fixture.cookie = (await issueFixtureSession(payload, user, false, new Headers())).cookie;
    await save();
    const job = await payload.create({
      collection: 'payload-jobs',
      overrideAccess: true,
      data: {
        taskSlug: 'account-export',
        input: { userId: user.id },
        queue: fixture.queue,
        hasError: true,
        totalTried: 3,
        processing: false,
        waitUntil: '2100-01-01T00:00:00.000Z',
        error: { name: 'SyntheticReviewError', message: `${'x'.repeat(2000)} ${fixture.marker}` },
      },
    });
    fixture.jobId = job.id;
    await save();
  } else {
    const fixture = schema.parse(JSON.parse(await readFile(file, 'utf8')));
    const user =
      fixture.userId === undefined
        ? null
        : await payload.findByID({
            collection: 'users',
            id: fixture.userId,
            overrideAccess: true,
            depth: 0,
          });
    if (user && (user.email !== fixture.email || !user.email.endsWith('.invalid')))
      throw new Error('Refusing to delete a nonsynthetic job reviewer.');
    if (fixture.jobId !== undefined) {
      const { docs } = await payload.find({
        collection: 'payload-jobs',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { id: { equals: fixture.jobId } },
      });
      const job = docs[0];
      if (
        job &&
        (!user ||
          job.queue !== fixture.queue ||
          !job.input ||
          typeof job.input !== 'object' ||
          Reflect.get(job.input, 'userId') !== user.id)
      )
        throw new Error('Refusing to delete an unrelated job.');
      if (job)
        await payload.delete({ collection: 'payload-jobs', id: job.id, overrideAccess: true });
    }
    if (user) {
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
