import { getPayload } from 'payload';
import pg from 'pg';
import { z } from 'zod';

import { env } from '../src/lib/env';
import { seedFanBlog } from '../src/modules/demo/blog';
import { assertDemoDatabase } from '../src/modules/demo/guard';
import { refreshTripSample } from '../src/modules/demo/refresh-trip';
import config from '../src/payload.config';

const [action] = z.union([z.tuple([]), z.tuple([z.literal('trip')])]).parse(process.argv.slice(2));
assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
if (env.PAYMENTS_MODE !== 'test' || env.PAYLOAD_JOBS_AUTORUN)
  throw new Error('Local TEST configuration required.');
const lock = new pg.Client({ connectionString: env.DATABASE_URI });
await lock.connect();
try {
  const { rows } = await lock.query<{ locked: boolean }>(
    "SELECT pg_try_advisory_lock(hashtext('greywiese-demo-reset')) AS locked",
  );
  if (!rows[0]?.locked) throw new Error('Another demo command is running.');
  const payload = await getPayload({ config });
  try {
    if (action === 'trip') console.info(await refreshTripSample(payload));
    else await seedFanBlog(payload);
  } finally {
    await payload.destroy();
  }
} finally {
  await lock.end();
}
