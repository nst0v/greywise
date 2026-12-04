import { writeFile } from 'node:fs/promises';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getRedis } from '@/lib/redis';

import { issueFixtureSession } from './auth-session';

const output = process.argv[2];
if (
  !output ||
  new URL(env.DATABASE_URI).pathname !== '/greywiese_demo_verify' ||
  env.NODE_ENV === 'production'
)
  throw new Error(
    'Demo browser sessions are only allowed in the disposable verification database.',
  );
const payload = await getPayloadClient();
try {
  const artist = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { demo: { equals: true }, roles: { contains: 'artist' } },
  });
  const user = artist.docs[0];
  if (!user) throw new Error('Run demo:reset first');
  const session = await issueFixtureSession(payload, user, false, new Headers());
  const fans = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    sort: 'id',
    where: { demo: { equals: true }, roles: { contains: 'fan' } },
  });
  const fan = fans.docs[0];
  if (!fan) throw new Error('Missing demo voter');
  const fanSession = await issueFixtureSession(payload, fan, false, new Headers());
  const contests = await payload.find({
    collection: 'contests',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { demo: { equals: true }, status: { equals: 'voting' } },
  });
  const contest = contests.docs[0];
  if (!contest) throw new Error('Missing voting fixture');
  const entries = await payload.find({
    collection: 'fanUploads',
    overrideAccess: true,
    depth: 0,
    limit: 2,
    sort: 'id',
    where: { contest: { equals: contest.id } },
  });
  const upload = entries.docs[1];
  if (!upload) throw new Error('Missing alternate vote');
  await writeFile(
    output,
    JSON.stringify({
      cookie: session.cookie,
      fanCookie: fanSession.cookie,
      contestId: contest.id,
      uploadId: upload.id,
    }),
    { mode: 0o600 },
  );
  // Session issue creates audit rows; tag only this disposable artist's technical records.
  await payload.db.drizzle.execute(
    (await import('@payloadcms/db-postgres'))
      .sql`UPDATE auth_audit_logs SET demo=true WHERE user_id IN (${user.id},${fan.id})`,
  );
} finally {
  getRedis().disconnect();
  await payload.destroy();
}
