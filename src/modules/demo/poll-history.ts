import 'server-only';

import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { isAvailable, isOpen } from '@/modules/polls/model';

import { assertDemoDatabase } from './guard';
import { originalPoll } from './previous-trip-sample';
import { tripPoll } from './trip';
import { day, demoContext, demoWriter } from './writer';

import type { Locale } from '@/i18n/config';
import type { Poll } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const counts = [46, 83, 28] as const;
const choices = counts.flatMap((count, i) => Array.from({ length: count }, () => i));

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

async function insertHistory(req: PayloadRequest) {
  const { payload } = req;
  const read = { req, overrideAccess: true, depth: 0, fallbackLocale: false } as const;
  const existing = await payload.find({
    ...read,
    collection: 'polls',
    locale: 'ru',
    limit: 1,
    trash: true,
  });
  const trip = existing.docs[0];
  const now = Date.now();
  // Only extend the predefined trip example. Never reuse an existing poll for demo votes.
  if (existing.totalDocs !== 1 || !trip || !originalTrip(trip, 'ru', now) || !trip.publishedAt)
    return { changed: false, reason: 'no-single-trip-example' };
  const uk = await payload.findByID({ ...read, collection: 'polls', locale: 'uk', id: trip.id });
  if (!originalTrip(uk, 'uk', now)) return { changed: false, reason: 'edited-trip-example' };

  const end = Date.parse(trip.publishedAt) - day;
  const start = end - 7 * day;
  const publishedAt = new Date(start).toISOString();
  const candidates = await payload.find({
    ...read,
    collection: 'users',
    limit: choices.length,
    sort: 'id',
    where: {
      demo: { equals: true },
      roles: { contains: 'fan' },
      createdAt: { less_than_equal: publishedAt },
      deletedAt: { exists: false },
      anonymizedAt: { exists: false },
      bannedAt: { exists: false },
    },
    select: { demo: true, roles: true, email: true },
  });
  const voters = candidates.docs.filter(
    (user) =>
      user.demo &&
      user.roles.includes('fan') &&
      /^demo-fan-\d+@greywiese\.invalid$/u.test(user.email),
  );
  if (
    voters.length !== choices.length ||
    new Set(voters.map((user) => user.id)).size !== choices.length
  )
    return { changed: false, reason: 'insufficient-demo-fans' };

  const writer = demoWriter(payload, undefined, req);
  const poll = await writer.bilingual('polls', (locale) => ({
    title: originalPoll[locale].title,
    options: originalPoll[locale].labels.map((label) => ({ label })),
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
  for (const [index, voter] of voters.entries()) {
    // Interleave the three choices through the week, with one vote per fictional member.
    const choice = choices[(index * 47) % choices.length];
    const optionId = choice === undefined ? undefined : archived.options[choice]?.id;
    if (!optionId) throw new Error('Missing archived demo option.');
    await writer.create('pollVotes', {
      poll: archived.id,
      user: voter.id,
      optionId,
      createdAt: new Date(
        start + ((index + 1) * (end - start)) / (voters.length + 1),
      ).toISOString(),
    });
  }
  return { changed: true, pollId: archived.id, activeId: trip.id, votes: voters.length };
}

export async function seedPollHistory(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Poll history requires a transaction.');
  try {
    const req = await createLocalReq(
      { req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const result = await insertHistory(req);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
