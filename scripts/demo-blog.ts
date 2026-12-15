import { getPayload } from 'payload';
import pg from 'pg';
import { z } from 'zod';

import { env } from '../src/lib/env';
import { backfillMapMedals } from '../src/modules/badges/map-backfill';
import { seedFanBlog } from '../src/modules/demo/blog';
import { addBerlinMeeting } from '../src/modules/demo/events';
import { seedFanMap } from '../src/modules/demo/fan-map';
import { assertDemoDatabase } from '../src/modules/demo/guard';
import { seedPollHistory } from '../src/modules/demo/poll-history';
import { seedPostConversations } from '../src/modules/demo/post-comments';
import { refreshChannel } from '../src/modules/demo/refresh-channel';
import { refreshCommunity } from '../src/modules/demo/refresh-community';
import { refreshTripSample } from '../src/modules/demo/refresh-trip';
import config from '../src/payload.config';

const [action] = z
  .union([
    z.tuple([]),
    z.tuple([
      z.enum([
        'trip',
        'berlin',
        'poll-history',
        'poll-activity',
        'community',
        'post-comments',
        'fan-map',
        'channel',
      ]),
    ]),
  ])
  .parse(process.argv.slice(2));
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
    else if (action === 'poll-history') console.info(await seedPollHistory(payload));
    else if (action === 'poll-activity') console.info(await seedPollHistory(payload, 'groom'));
    else if (action === 'berlin') console.info(await addBerlinMeeting(payload));
    else if (action === 'channel') console.info(await refreshChannel(payload));
    else if (action === 'community') console.info(await refreshCommunity(payload));
    else if (action === 'post-comments') console.info(await seedPostConversations(payload));
    else if (action === 'fan-map') {
      console.info(await seedFanMap(payload.db.drizzle));
      await backfillMapMedals(payload.db.drizzle, 'demo');
    } else await seedFanBlog(payload);
  } finally {
    await payload.destroy();
  }
} finally {
  await lock.end();
}
