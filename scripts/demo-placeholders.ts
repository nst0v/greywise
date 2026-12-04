import { getPayload } from 'payload';
import pg from 'pg';

import { env } from '../src/lib/env';
import { assertDemoDatabase } from '../src/modules/demo/guard';
import { replaceExampleImages } from '../src/modules/demo/placeholders';
import config from '../src/payload.config';

assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'placeholders');
if (env.PAYLOAD_JOBS_AUTORUN) throw new Error('Use PAYLOAD_JOBS_AUTORUN=false.');
const lock = new pg.Client({ connectionString: env.DATABASE_URI });
await lock.connect();
try {
  const result = await lock.query<{ locked: boolean }>(
    "SELECT pg_try_advisory_lock(hashtext('greywiese-demo-reset')) AS locked",
  );
  if (!result.rows[0]?.locked) throw new Error('Another demo command is running.');
  const payload = await getPayload({ config });
  try {
    console.info('Replacing only local example media with neutral placeholders…');
    console.info(await replaceExampleImages(payload));
  } finally {
    await payload.destroy();
  }
} finally {
  await lock.end();
}
