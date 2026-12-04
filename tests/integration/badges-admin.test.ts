import { randomInt, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import {
  getAdminLeaderboard,
  getBadgeAdminOptions,
  manualBadgeAward,
} from '@/modules/badges/admin';
import { importTicketCodes, verifyTicketCode } from '@/modules/badges/tickets';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const sessions: Headers[] = [];
const events: number[] = [];
let badgeId = 0;
const marker = randomUUID();
const code = (suffix: string) => `TICKET-${marker}-${suffix}`;
function actor(index: number) {
  const headers = sessions[index];
  if (!headers) throw new Error('Missing badge admin actor.');
  return headers;
}
function fan(index = 1) {
  const user = users[index];
  if (!user) throw new Error('Missing badge admin user.');
  return user;
}
function eventId(index = 0) {
  const id = events[index];
  if (!id) throw new Error('Missing badge event.');
  return id;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  for (const role of ['artist', 'fan', 'fan', 'moderator'] as const) {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      disableVerificationEmail: true,
      context: { skipPasswordBreachCheck: true },
      data: userFactory('ru', randomInt(100_000_000, 900_000_000), role),
    });
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    sessions.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  for (let index = 0; index < 3; index++) {
    const event = await payload.create({
      collection: 'events',
      overrideAccess: true,
      data: {
        title: 'Вечер вместе',
        slug: `tickets-${marker}-${index}`,
        city: 'Київ',
        venue: 'Зал',
        startsAt: new Date(Date.now() + (index === 1 ? 86400000 : -3600000)).toISOString(),
        status: 'scheduled',
        timezone: 'UTC',
        _status: 'published',
        singleLanguage: true,
        publishedAt: new Date(Date.now() - 86400000).toISOString(),
      },
    });
    events.push(event.id);
  }
}, 60000);

afterAll(async () => {
  if (!payload) return;
  const ids = users.map((user) => user.id);
  await payload.db.drizzle.execute(
    sql`DELETE FROM payload_jobs WHERE task_slug::text LIKE 'badge-%' AND ((input->>'recordId')::text IN (${sql.join(
      [...ids, ...events].map((id) => sql`${String(id)}`),
      sql`,`,
    )}) OR input->'event'->>'userId' IN (${sql.join(
      ids.map((id) => sql`${String(id)}`),
      sql`,`,
    )}))`,
  );
  for (const collection of [
    'badgeEvents',
    'xpEvents',
    'userBadges',
    'authAuditLogs',
    'notifications',
  ] as const)
    await payload.delete({ collection, overrideAccess: true, where: { user: { in: ids } } });
  await payload.delete({
    collection: 'ticketCodes',
    overrideAccess: true,
    where: { event: { in: events } },
  });
  await payload.delete({
    collection: 'eventAttendance',
    overrideAccess: true,
    where: { user: { in: ids } },
  });
  await payload.delete({
    collection: 'threads',
    overrideAccess: true,
    where: { linkedCollection: { equals: 'events' }, linkedId: { in: events } },
  });
  for (const id of events) await payload.delete({ collection: 'events', id, overrideAccess: true });
  if (badgeId) await payload.delete({ collection: 'badges', id: badgeId, overrideAccess: true });
  for (const id of ids) await payload.delete({ collection: 'users', id, overrideAccess: true });
  await payload.destroy();
}, 60000);

describe('artist rewards and ticket codes on PostgreSQL', () => {
  it('lets the artist create criteria, rejects malformed conditions and bounds fan administration', async () => {
    const req = await createLocalReq({ user: fan(0) }, payload);
    const badge = await payload.create({
      collection: 'badges',
      req,
      overrideAccess: false,
      data: {
        code: `manual-${marker}`,
        title: 'Наш вечер',
        rarity: 'rare',
        criteria: { type: 'manual' },
      },
    });
    badgeId = badge.id;
    await expect(
      payload.update({
        collection: 'badges',
        id: badge.id,
        req,
        overrideAccess: false,
        data: { criteria: { type: 'counter', event: 'PostCreated', threshold: 0 } },
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      manualBadgeAward(actor(1), { badgeId, userId: fan().id, action: 'award' }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      manualBadgeAward(actor(3), { badgeId, userId: fan().id, action: 'award' }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(getAdminLeaderboard(actor(1), {})).rejects.toMatchObject({ status: 403 });
    const options = await getBadgeAdminOptions(actor(0), { query: fan().nickname, locale: 'ru' });
    expect(options.users).toContainEqual({ id: fan().id, nickname: fan().nickname });
  });

  it('makes manual award/revoke idempotent and keeps an acknowledged badge from toasting again', async () => {
    const input = { badgeId, userId: fan().id, action: 'award' as const };
    const results = await Promise.all([
      manualBadgeAward(actor(0), input),
      manualBadgeAward(actor(0), input),
    ]);
    expect(results[0]?.awardId).toBe(results[1]?.awardId);
    const id = results[0]?.awardId;
    if (!id) throw new Error('Missing manual award.');
    const notifiedAt = new Date().toISOString();
    await payload.update({
      collection: 'userBadges',
      id,
      overrideAccess: true,
      data: { notifiedAt },
    });
    await manualBadgeAward(actor(0), { ...input, action: 'revoke' });
    await manualBadgeAward(actor(0), input);
    const awards = await payload.find({
      collection: 'userBadges',
      overrideAccess: true,
      where: { user: { equals: fan().id }, badge: { equals: badgeId } },
      depth: 0,
    });
    expect(awards.totalDocs).toBe(1);
    expect(awards.docs[0]).toMatchObject({ revokedAt: null, notifiedAt, sourceKey: 'manual' });
  });

  it('imports hashed codes and reports duplicates within the file and database', async () => {
    await expect(
      importTicketCodes(actor(1), { eventId: eventId(), csv: code('A') }),
    ).rejects.toMatchObject({ status: 403 });
    const result = await importTicketCodes(actor(0), {
      eventId: eventId(),
      csv: `code\n${code('A')}\n${code('A')}\n${code('B')}`,
    });
    expect(result.imported).toBe(2);
    expect(result.duplicates).toEqual([{ row: 3, code: code('A'), reason: 'file' }]);
    const repeated = await importTicketCodes(actor(0), { eventId: eventId(), csv: code('A') });
    expect(repeated).toMatchObject({
      imported: 0,
      duplicates: [{ row: 1, code: code('A'), reason: 'existing' }],
    });
    const tickets = await payload.find({
      collection: 'ticketCodes',
      overrideAccess: true,
      where: { event: { equals: eventId() } },
      depth: 0,
    });
    expect(tickets.docs.map((ticket) => ticket.codeHash)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^[a-f0-9]{64}$/u)]),
    );
  });

  it('rejects unknown/reused codes and atomically gives a ticket to only one of two fans', async () => {
    expect(await verifyTicketCode(actor(1), { code: code('UNKNOWN') })).toEqual({
      ok: false,
      error: 'unknown',
    });
    const results = await Promise.all([
      verifyTicketCode(actor(1), { code: code('A') }),
      verifyTicketCode(actor(2), { code: code('A') }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results).toContainEqual({ ok: false, error: 'used' });
    const winner = results[0]?.ok ? 1 : 2;
    expect(await verifyTicketCode(actor(winner), { code: code('B') })).toEqual({
      ok: false,
      error: 'alreadyClaimed',
    });
    const attendance = await payload.find({
      collection: 'eventAttendance',
      overrideAccess: true,
      where: { event: { equals: eventId() }, type: { equals: 'attended' } },
    });
    expect(attendance.totalDocs).toBe(1);
    expect(attendance.docs[0]?.verifiedAt).toBeTruthy();
  });

  it('permits a different concert but never verifies a future or canceled event', async () => {
    await importTicketCodes(actor(0), { eventId: eventId(1), csv: code('FUTURE') });
    expect(await verifyTicketCode(actor(1), { code: code('FUTURE') })).toEqual({
      ok: false,
      error: 'notStarted',
    });
    await importTicketCodes(actor(0), { eventId: eventId(2), csv: code('NEXT') });
    expect(
      await verifyTicketCode(actor(1), { code: code('NEXT'), eventId: eventId(2) }),
    ).toMatchObject({ ok: true, eventId: eventId(2) });
    await payload.update({
      collection: 'events',
      id: eventId(1),
      overrideAccess: true,
      data: { status: 'canceled', startsAt: new Date(Date.now() - 3600000).toISOString() },
    });
    expect(await verifyTicketCode(actor(2), { code: code('FUTURE') })).toEqual({
      ok: false,
      error: 'notStarted',
    });
  });
});
