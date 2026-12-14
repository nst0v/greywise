import 'server-only';

import { randomBytes } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { env } from '@/lib/env';

import { channelPost } from './channel-posts';
import { assertDemoDatabase } from './guard';
import { originalSample, tripSlug } from './previous-trip-sample';
import { tripNote, tripPoll } from './trip';
import { day, demoContext } from './writer';

import type { Locale } from '@/i18n/config';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

async function originalVersions(req: PayloadRequest, collection: 'polls' | 'posts', id: number) {
  const versions = await req.payload.findVersions({
    collection,
    req,
    overrideAccess: true,
    depth: 0,
    limit: 3,
    sort: '-id',
    where: { parent: { equals: id } },
  });
  // The demo writer saves two drafts and publishes once. An extra draft, even if
  // the public version is still unchanged, belongs to an editor.
  return (
    versions.totalDocs === 3 &&
    versions.docs[0]?.latest === true &&
    versions.docs[0]?.version._status === 'published' &&
    versions.docs[1]?.version._status === 'draft' &&
    versions.docs[2]?.version._status === 'draft'
  );
}

export async function refreshTripInTransaction(req: PayloadRequest) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const { payload } = req;
  const transactionID = await req.transactionID;
  const db = payload.db.sessions?.[String(transactionID)]?.db as
    Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
  if (!db) throw new Error('Missing local transaction.');
  // Voting takes a shared row lock on this same poll.
  await db.execute(sql`SELECT id FROM polls WHERE demo=true ORDER BY id FOR UPDATE`);
  await db.execute(
    sql`SELECT id FROM posts WHERE demo=true AND series='together' ORDER BY id FOR UPDATE`,
  );

  const read = { req, overrideAccess: true, depth: 0, fallbackLocale: false, trash: true } as const;
  const polls = await payload.find({ ...read, collection: 'polls', locale: 'ru', limit: 1 });
  const posts = await payload.find({
    ...read,
    collection: 'posts',
    locale: 'ru',
    limit: 1,
    where: { slug: { equals: tripSlug } },
  });
  const poll = polls.docs[0];
  const post = posts.docs[0];
  if (
    polls.totalDocs !== 1 ||
    posts.totalDocs !== 1 ||
    !poll ||
    !post ||
    typeof post.author !== 'number' ||
    !originalSample(poll, post, 'ru')
  )
    return { changed: false, reason: 'no-matching-sample' };

  const ukPoll = await payload.findByID({
    ...read,
    collection: 'polls',
    locale: 'uk',
    id: poll.id,
  });
  const ukPost = await payload.findByID({
    ...read,
    collection: 'posts',
    locale: 'uk',
    id: post.id,
  });
  const artist = await payload.findByID({
    ...read,
    collection: 'users',
    id: post.author,
    disableErrors: true,
  });
  if (
    !artist?.demo ||
    artist.deletedAt ||
    !artist.roles.includes('artist') ||
    !originalSample(ukPoll, ukPost, 'uk') ||
    ukPoll.options.some((row, i) => row.id !== poll.options[i]?.id) ||
    !(await originalVersions(req, 'polls', poll.id)) ||
    !(await originalVersions(req, 'posts', post.id))
  )
    return { changed: false, reason: 'edited-sample' };

  const { totalDocs: votes } = await payload.count({
    collection: 'pollVotes',
    req,
    overrideAccess: true,
    where: { poll: { equals: poll.id } },
  });
  // A stale browser must not count an old answer as a country. Both languages
  // share new row IDs. When votes exist the original poll remains readable.
  const rowIds = tripPoll('ru').options.map(() => randomBytes(12).toString('hex'));
  const now = Date.now();
  const resetDates = votes > 0 || Date.parse(poll.endsAt) <= now;
  const pollFields = (locale: Locale) => {
    const { title, options } = tripPoll(locale);
    return {
      title,
      options: options.map((entry, i) => ({ ...entry, id: rowIds[i] })),
      ...(resetDates
        ? {
            publishedAt: new Date(now).toISOString(),
            endsAt: new Date(now + 7 * day).toISOString(),
          }
        : { endsAt: poll.endsAt }),
    };
  };
  const shared = { req, overrideAccess: true, depth: 0, context: { ...demoContext } } as const;
  const draft = { ...shared, collection: 'polls', locale: 'ru', draft: true } as const;
  const first =
    votes > 0
      ? await payload.create({
          ...draft,
          data: { ...pollFields('ru'), demo: true, _status: 'draft' },
        })
      : await payload.update({
          ...draft,
          id: poll.id,
          data: { ...pollFields('ru'), _status: 'draft' },
        });
  await payload.update({
    ...shared,
    collection: 'polls',
    id: first.id,
    locale: 'uk',
    draft: true,
    data: pollFields('uk'),
  });
  await payload.update({
    ...shared,
    collection: 'polls',
    id: first.id,
    locale: 'ru',
    data: { _status: 'published' },
  });
  for (const locale of ['ru', 'uk'] as const) {
    const { title, excerpt, body } = channelPost({ ...tripNote, slug: tripSlug }, locale, now);
    await payload.update({
      ...shared,
      collection: 'posts',
      id: post.id,
      locale,
      draft: true,
      data: { title, excerpt, body, _status: 'draft' },
    });
  }
  await payload.update({
    ...shared,
    collection: 'posts',
    id: post.id,
    locale: 'ru',
    data: { _status: 'published' },
  });
  return { changed: true, pollId: first.id, postId: post.id, preservedVotes: votes };
}

export async function refreshTripSample(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Trip sample requires a database transaction.');
  try {
    const req = await createLocalReq(
      { req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const result = await refreshTripInTransaction(req);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
