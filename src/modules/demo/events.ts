import 'server-only';

import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { findFanCity } from '@/modules/fan-creations/cities';
import { plainBody } from '@/modules/forum/content-threads';

import { demoAuthor } from './blog';
import { assertDemoDatabase } from './guard';
import { demoTexts } from './seed-accounts';
import { day, demoContext, demoDate, demoWriter } from './writer';

import type { DemoWriter } from './writer';
import type { Payload } from 'payload';

const kyiv = { city: 'kyiv', countryCode: 'UA', timezone: 'Europe/Kyiv' };
const warsaw = { city: 'warsaw', countryCode: 'PL', timezone: 'Europe/Warsaw' };
const prague = { city: 'prague', countryCode: 'CZ', timezone: 'Europe/Prague' };
const berlin = { city: 'berlin', countryCode: 'DE', timezone: 'Europe/Berlin' };

// The original six slugs also identify archived meetings linked to fan uploads.
const original = [
  { ...kyiv, daysAfter: 10 },
  { ...warsaw, daysAfter: 22 },
  { ...prague, daysAfter: 34 },
  { ...kyiv, daysAfter: -26 },
  { ...warsaw, daysAfter: -33 },
  { ...prague, daysAfter: -40 },
] as const;
export const demoMeetings = [...original, { ...berlin, daysAfter: 46 }];
const slug = (index: number) => `demo-evening-${index + 1}`;

export function createDemoMeeting(writer: DemoWriter, index: number, now: number) {
  const meeting = demoMeetings[index];
  const city = meeting && findFanCity(meeting.city);
  if (!meeting || !city) throw new Error('Missing demo meeting city.');
  return writer.bilingual('events', (locale) => {
    const copy = demoTexts[locale];
    const note = copy.eventNotes[index];
    if (!note) throw new Error('Missing demo meeting description.');
    return {
      title: copy.eventTitle,
      slug: slug(index),
      city: city[locale],
      countryCode: meeting.countryCode,
      timezone: meeting.timezone,
      venue: copy.venue,
      description: plainBody(note),
      startsAt: demoDate(now, -meeting.daysAfter),
      status: meeting.daysAfter > 0 ? 'scheduled' : 'completed',
      publishedAt: demoDate(now, 50),
    };
  });
}

export async function addBerlinMeeting(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'participation');
  const existing = await payload.find({
    collection: 'events',
    locale: 'ru',
    fallbackLocale: false,
    overrideAccess: true,
    draft: true,
    trash: true,
    limit: demoMeetings.length,
    depth: 0,
    select: { slug: true, demo: true, startsAt: true, _status: true, deletedAt: true },
  });
  const samples = new Map(existing.docs.map((event) => [event.slug, event]));
  const pragueIndex = 2;
  const last = samples.get(slug(pragueIndex));
  if (
    !last ||
    existing.totalDocs !== original.length ||
    !original.every((_, index) => {
      const event = samples.get(slug(index));
      return event?.demo && !event.deletedAt && event._status === 'published';
    })
  )
    return { created: false };

  const artist = await demoAuthor(payload);
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Demo meetings require a transaction.');
  try {
    const req = await createLocalReq(
      { user: artist, req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const start = Math.max(Date.now(), Date.parse(last.startsAt));
    const baseline = start - original[pragueIndex].daysAfter * day;
    const event = await createDemoMeeting(
      demoWriter(payload, artist, req),
      original.length,
      baseline,
    );
    await payload.db.commitTransaction(transactionID);
    return { created: true, id: event.id };
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
