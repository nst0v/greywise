import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';

import { getPayload } from 'payload';
import pg from 'pg';
import { z } from 'zod';

import { env } from '../src/lib/env';
import { backfillMapMedals } from '../src/modules/badges/map-backfill';
import { seedFanBlog } from '../src/modules/demo/blog';
import { seedFanMap } from '../src/modules/demo/fan-map';
import { assertDemoDatabase } from '../src/modules/demo/guard';
import { purgeDemo } from '../src/modules/demo/purge';
import { seedAccounts } from '../src/modules/demo/seed-accounts';
import { seedAnalytics } from '../src/modules/demo/seed-analytics';
import { seedCommunity } from '../src/modules/demo/seed-community';
import { seedContent } from '../src/modules/demo/seed-content';
import { assertDemoDataset } from '../src/modules/demo/verify';
import { demoWriter } from '../src/modules/demo/writer';
import config from '../src/payload.config';

const mode = z.enum(['reset', 'purge']).parse(process.argv[2]);
assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, mode);
if (mode === 'reset' && env.PAYMENTS_MODE !== 'test')
  throw new Error('Demo reset requires TEST payments.');
if (env.PAYLOAD_JOBS_AUTORUN) throw new Error('Demo commands require PAYLOAD_JOBS_AUTORUN=false.');
const lock = new pg.Client({ connectionString: env.DATABASE_URI });
await lock.connect();
const acquired = await lock.query<{ locked: boolean }>(
  "SELECT pg_try_advisory_lock(hashtext('greywiese-demo-reset')) AS locked",
);
if (!acquired.rows[0]?.locked) {
  await lock.end();
  throw new Error('Another demo command is running.');
}
try {
  const payload = await getPayload({ config });
  try {
    console.info('Checking references and removing only demo-tagged records/files…');
    const removed = await purgeDemo(payload);
    await rm('.next/cache/fetch-cache', { recursive: true, force: true });
    const credentialsFile =
      new URL(env.DATABASE_URI).pathname === '/greywiese'
        ? '.local/demo-credentials.json'
        : '.local/demo-credentials-verification.json';
    await rm(credentialsFile, { force: true });
    console.info(`Demo cleanup complete (${removed.files} file references).`);
    if (mode === 'reset') {
      const now = Date.now();
      const batch = randomUUID();
      const writer = demoWriter(payload);
      console.info('Creating fictional accounts and neutral avatars…');
      const accounts = await seedAccounts(payload, writer, batch, now);
      await seedFanMap(payload.db.drizzle);
      await backfillMapMedals(payload.db.drizzle, 'demo');
      console.info('Creating bilingual music, editorial, courses and shop…');
      const content = await seedContent(
        payload,
        demoWriter(payload, accounts.artist),
        accounts,
        batch,
        now,
      );
      console.info('Creating fan wall, contests and authored conversations…');
      await seedCommunity(payload, writer, accounts, content, batch, now);
      console.info('Creating sixty days of marked analytics fixtures…');
      await seedAnalytics(accounts, batch, now);
      await seedFanBlog(payload);
      await assertDemoDataset(payload);
      console.info(`Demo verified. Credentials: ${credentialsFile} (private, ignored by Git).`);
    }
  } finally {
    await payload.destroy();
  }
} finally {
  await lock.end();
}
