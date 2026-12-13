import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { isAvailable, isOpen } from '@/modules/polls/model';

import { assertDemoDatabase } from './guard';
import { choicesFor, demoVoters, writeDemoVotes } from './poll-votes';
import { originalPoll } from './previous-trip-sample';
import { tripPoll } from './trip';
import { day, demoContext, demoWriter } from './writer';

import type { Locale } from '@/i18n/config';
import type { Poll } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

const groomPoll = {
  ru: {
    title: 'Какой жених больше подходит Игорю?',
    labels: ['Из 1-го выпуска', 'Из 2-го выпуска', 'Из 3-го выпуска'],
  },
  uk: {
    title: 'Хто з наречених найбільше пасує Ігореві?',
    labels: ['З 1-го випуску', 'З 2-го випуску', 'З 3-го випуску'],
  },
};
const vlogChoices = choicesFor([46, 83, 28]);
const tripChoices = choicesFor([29, 51, 20]);
const groomChoices = choicesFor([39, 43, 61]);

function originalTrip(row: Poll, locale: Locale, now: number) {
  const expected = tripPoll(locale);
  return (
    row.demo === true &&
    !row.resultPost &&
    !row.minLevel &&
    !row.singleLanguage &&
    isAvailable(row, now) &&
    isOpen(row.endsAt, now) &&
    row.title === expected.title &&
    row.options.length === expected.options.length &&
    row.options.every((option, i) => option.label === expected.options[i]?.label)
  );
}

async function newTravelVoters(req: PayloadRequest, trip: Poll, start: number) {
  const prior = await req.payload.find({
    req,
    overrideAccess: true,
    depth: 0,
    collection: 'pollVotes',
    where: { poll: { equals: trip.id } },
    select: { user: true, demo: true },
    limit: 300,
  });
  if (prior.hasNextPage || prior.docs.some((vote) => vote.demo)) return null;
  const exclude = prior.docs.map(({ user }) => (typeof user === 'number' ? user : user.id));
  return demoVoters(req, start, tripChoices.length, exclude);
}

type Sample = 'vlog' | 'groom';

async function insertHistory(req: PayloadRequest, sample: Sample) {
  const { payload } = req;
  const withTravelVotes = sample === 'groom';
  if (withTravelVotes) {
    // castVote takes a shared lock on this row before looking up the member's vote.
    const db = payload.db.sessions?.[String(await req.transactionID)]?.db as
      Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
    if (!db) throw new Error('Missing poll transaction.');
    await db.execute(sql`SELECT id FROM polls WHERE demo=true ORDER BY id FOR UPDATE`);
  }
  const read = { req, overrideAccess: true, depth: 0, fallbackLocale: false } as const;
  const existing = await payload.find({
    ...read,
    collection: 'polls',
    locale: 'ru',
    limit: 2,
    trash: true,
    draft: true,
  });
  const now = Date.now();
  // Only extend the original local fixtures. Count drafts and trash to avoid duplicates.
  const trip = existing.docs.find((row) => originalTrip(row, 'ru', now));
  if (!trip?.publishedAt || existing.totalDocs !== (withTravelVotes ? 2 : 1))
    return { changed: false, reason: 'no-matching-examples' };
  if (
    withTravelVotes &&
    !existing.docs.some(
      (row) =>
        row.demo &&
        row.title === originalPoll.ru.title &&
        isAvailable(row, now) &&
        !isOpen(row.endsAt, now),
    )
  )
    return { changed: false, reason: 'missing-vlog' };
  const uk = await payload.findByID({
    ...read,
    collection: 'polls',
    locale: 'uk',
    id: trip.id,
    draft: true,
  });
  if (
    !originalTrip(uk, 'uk', now) ||
    uk.options.some((option, i) => option.id !== trip.options[i]?.id)
  )
    return { changed: false, reason: 'edited-trip-example' };

  const opened = Date.parse(trip.publishedAt);
  const end = opened - (withTravelVotes ? day / 4 : day);
  const start = end - (withTravelVotes ? 5 : 7) * day;
  const publishedAt = new Date(start).toISOString();
  const copy = withTravelVotes ? groomPoll : originalPoll;
  const choices = withTravelVotes ? groomChoices : vlogChoices;
  const voters = await demoVoters(req, start, choices.length);
  if (!voters) return { changed: false, reason: 'insufficient-demo-fans' };
  const travelVoters = withTravelVotes ? await newTravelVoters(req, trip, opened) : [];
  if (!travelVoters) return { changed: false, reason: 'travel-votes-unavailable' };

  const writer = demoWriter(payload, undefined, req);
  const poll = await writer.bilingual('polls', (locale) => ({
    title: copy[locale].title,
    options: copy[locale].labels.map((label) => ({ label })),
    publishedAt,
    createdAt: publishedAt,
    endsAt: new Date(end).toISOString(),
  }));
  const archived = await payload.findByID({
    ...read,
    collection: 'polls',
    locale: 'ru',
    id: poll.id,
  });
  if (
    !archived.demo ||
    archived.id === trip.id ||
    isOpen(archived.endsAt, now) ||
    !isAvailable(archived, now)
  )
    throw new Error('Expected a new closed demo poll.');
  await writeDemoVotes(writer, archived, voters, choices, start, end);
  if (withTravelVotes) await writeDemoVotes(writer, trip, travelVoters, tripChoices, opened, now);
  return {
    changed: true,
    pollId: archived.id,
    activeId: trip.id,
    votes: voters.length,
    travelVotes: travelVoters.length,
  };
}

export async function seedPollHistory(payload: Payload, sample: Sample = 'vlog') {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Poll history requires a transaction.');
  try {
    const req = await createLocalReq(
      { req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const result = await insertHistory(req, sample);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
