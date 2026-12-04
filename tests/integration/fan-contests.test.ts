import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { fanCities } from '@/modules/fan-creations/cities';
import { awardFanOfMonth, notifyContest } from '@/modules/fan-creations/contest-jobs';
import {
  contestVoteCounts,
  listContests,
  listFanOfMonth,
  voteContest,
} from '@/modules/fan-creations/contests';
import { listFanCities } from '@/modules/fan-creations/map';
import { forumLexicalBody } from '@/modules/forum/markdown';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
const run = Date.now();
const created: { collection: CollectionSlug; id: number }[] = [];
const users: User[] = [];
const headers: Headers[] = [];
let contestId = 0;
let first = 0;
let second = 0;
const keep = <T extends { id: number }>(collection: CollectionSlug, record: T) => {
  created.push({ collection, id: record.id });
  return record;
};
const actor = (index: number) => {
  const value = headers[index];
  if (!value) throw new Error('Missing fixture');
  return value;
};

beforeAll(async () => {
  payload = await getPayloadClient();
  for (let index = 0; index < 3; index++) {
    const user = keep(
      'users',
      await payload.create({
        collection: 'users',
        overrideAccess: true,
        disableVerificationEmail: true,
        context: { skipPasswordBreachCheck: true },
        data: {
          ...userFactory('ru', (run + index) % 1_000_000_000, 'fan'),
          _verified: true,
          createdAt: new Date(Date.now() - (index === 1 ? 1 : 4) * 86400000).toISOString(),
        },
      }),
    );
    users.push(user);
    const session = await issueSession(payload, user, false, new Headers());
    if (index === 2)
      await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        data: { _verified: false },
      });
    headers.push(
      new Headers({ cookie: session.cookie.split(';')[0] ?? '', origin: env.NEXT_PUBLIC_SITE_URL }),
    );
  }
  contestId = keep(
    'contests',
    await payload.create({
      collection: 'contests',
      overrideAccess: true,
      data: {
        title: 'Песня в кадре',
        slug: `contest-${run}`,
        rules: forumLexicalBody('Своя работа'),
        singleLanguage: true,
        startsAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        endsAt: new Date(Date.now() - 86400000).toISOString(),
        votingEndsAt: new Date(Date.now() + 86400000).toISOString(),
        status: 'voting',
        _status: 'published',
        hideVoteCounts: true,
      },
    }),
  ).id;
  for (let index = 0; index < 2; index++) {
    const upload = keep(
      'fanUploads',
      await payload.create({
        collection: 'fanUploads',
        overrideAccess: true,
        data: {
          author: users[0]?.id ?? 0,
          kind: 'text',
          caption: 'Слушаем вместе',
          language: 'ru',
          source: 'upload',
          status: 'approved',
          contest: contestId,
        },
      }),
    );
    if (index === 0) first = upload.id;
    else second = upload.id;
  }
}, 60000);

afterAll(async () => {
  if (!payload) return;
  await payload.db.drizzle.execute(
    sql`DELETE FROM payload_jobs WHERE task_slug='fan-contest-notification' AND input->>'contestId'=${String(contestId)}`,
  );
  await payload.delete({
    collection: 'notifications',
    overrideAccess: true,
    where: { groupKey: { equals: `contest:${contestId}` } },
  });
  await payload.delete({
    collection: 'contestVotes',
    overrideAccess: true,
    where: { contest: { equals: contestId } },
  });
  for (const collection of ['notifications', 'authAuditLogs'] as const)
    await payload.delete({
      collection,
      overrideAccess: true,
      where: { user: { in: users.map((user) => user.id) } },
    });
  for (const collection of ['badgeEvents', 'xpEvents'] as const)
    await payload.delete({
      collection,
      overrideAccess: true,
      where: { user: { in: users.map((user) => user.id) } },
    });
  const trackedAwards = created
    .filter((record) => record.collection === 'userBadges')
    .map((record) => record.id);
  await payload.delete({
    collection: 'userBadges',
    overrideAccess: true,
    where: {
      user: { in: users.map((user) => user.id) },
      ...(trackedAwards.length ? { id: { not_in: trackedAwards } } : {}),
    },
  });
  await payload.delete({
    collection: 'threads',
    overrideAccess: true,
    where: {
      linkedCollection: { equals: 'fanUploads' },
      linkedId: {
        in: created
          .filter((record) => record.collection === 'fanUploads')
          .map((record) => record.id),
      },
    },
  });
  for (const record of [...created].reverse())
    await payload.delete({ ...record, overrideAccess: true });
  await payload.destroy();
}, 60000);

describe('contest votes on PostgreSQL', () => {
  it('keeps one vote through simultaneous retries and allows changing it', async () => {
    await Promise.all([
      voteContest({ contestId, uploadId: first }, actor(0)),
      voteContest({ contestId, uploadId: first }, actor(0)),
    ]);
    const firstVotes = await payload.find({
      collection: 'contestVotes',
      overrideAccess: true,
      where: { contest: { equals: contestId } },
    });
    expect(firstVotes.totalDocs).toBe(1);
    await voteContest({ contestId, uploadId: second }, actor(0));
    const votes = await payload.find({
      collection: 'contestVotes',
      overrideAccess: true,
      depth: 0,
      where: { contest: { equals: contestId } },
    });
    expect(votes.totalDocs).toBe(1);
    expect(votes.docs[0]?.upload).toBe(second);
    expect(await contestVoteCounts(contestId)).toBeNull();
  });
  it('rejects new accounts, unverified emails and a foreign contest entry', async () => {
    await expect(voteContest({ contestId, uploadId: first }, actor(1))).rejects.toMatchObject({
      status: 403,
    });
    await expect(voteContest({ contestId, uploadId: first }, actor(2))).rejects.toMatchObject({
      status: 401,
    });
    await payload.update({
      collection: 'fanUploads',
      id: first,
      overrideAccess: true,
      data: { contest: null },
    });
    await expect(voteContest({ contestId, uploadId: first }, actor(0))).rejects.toMatchObject({
      status: 400,
    });
  });
  it('counts distinct opt-in fans, never repeated uploads or precise addresses', async () => {
    const existing = await payload.db.drizzle.execute(
      sql`SELECT DISTINCT city FROM fan_uploads WHERE status='approved' AND city_opt_in=true`,
    );
    const occupied = new Set(existing.rows.map((row) => row.city));
    const before = await listFanCities('uk');
    const city =
      fanCities.find((candidate) => !occupied.has(candidate.id)) ??
      fanCities.find((candidate) => before.some((point) => point.id === candidate.id));
    if (!city) throw new Error('No empty or publicly visible city for isolated map fixture');
    const baseline = before.find((point) => point.id === city.id);
    for (const [author, addedFans, addedUploads] of [
      [users[0], 1, 1],
      [users[0], 1, 2],
      [users[1], 2, 3],
      [users[2], 3, 4],
    ] as const) {
      if (!author) throw new Error('Missing author');
      keep(
        'fanUploads',
        await payload.create({
          collection: 'fanUploads',
          overrideAccess: true,
          data: {
            author: author.id,
            kind: 'text',
            caption: 'Город слушает',
            source: 'upload',
            language: 'ru',
            status: 'approved',
            city: city.id,
            cityOptIn: true,
          },
        }),
      );
      const point = (await listFanCities('uk')).find((candidate) => candidate.id === city.id);
      const fansCount = (baseline?.fansCount ?? 0) + addedFans;
      const uploadsCount = (baseline?.uploadsCount ?? 0) + addedUploads;
      if (fansCount < 3) expect(point).toBeUndefined();
      else
        expect(point).toEqual({
          id: city.id,
          name: city.uk,
          lat: city.lat,
          lng: city.lng,
          fansCount,
          uploadsCount,
        });
    }
  });
  it('awards the artist monthly choice once and exposes only its public projection', async () => {
    const month = `${1900 + (run % 70)}-${String((run % 12) + 1).padStart(2, '0')}`;
    const choice = keep(
      'fanOfMonth',
      await payload.create({
        collection: 'fanOfMonth',
        overrideAccess: true,
        data: { month, user: users[0]?.id ?? 0, note: 'Спасибо, что ты рядом' },
      }),
    );
    await awardFanOfMonth(payload, choice.id);
    await awardFanOfMonth(payload, choice.id);
    const badges = await payload.find({
      collection: 'badges',
      overrideAccess: true,
      depth: 0,
      where: { code: { equals: `fan-of-month-${month}` } },
    });
    const badge = badges.docs[0];
    if (!badge) throw new Error('Missing award badge');
    keep('badges', badge);
    const awards = await payload.find({
      collection: 'userBadges',
      overrideAccess: true,
      depth: 0,
      where: { badge: { equals: badge.id }, user: { equals: users[0]?.id ?? 0 } },
    });
    expect(awards.totalDocs).toBe(1);
    for (const award of awards.docs) keep('userBadges', award);
    const page = await listFanOfMonth('ru');
    const member = page.items.find((item) => item.month === month);
    expect(member?.nickname).toBe(users[0]?.nickname);
    expect(Object.keys(member ?? {}).sort()).toEqual(['month', 'nickname', 'note', 'profileHref']);
  });
  it('keeps preselected results private until the contest closes', async () => {
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { winnerUpload: second, artistComment: 'Твой голос остался с нами' },
    });
    const guest = await createLocalReq({}, payload);
    const publicContest = await payload.findByID({
      collection: 'contests',
      id: contestId,
      req: guest,
      overrideAccess: false,
      depth: 0,
    });
    expect(publicContest.winnerUpload).toBeUndefined();
    expect(publicContest.artistComment).toBeUndefined();
    const item = (await listContests('ru', new Headers(), 1, `contest-${run}`)).items[0];
    expect(item?.winnerUploadId).toBeUndefined();
    expect(item?.artistComment).toBe('');
    const user = users[0];
    if (!user) throw new Error('Missing fixture artist');
    const artist = await createLocalReq(
      { user: { ...user, roles: ['artist'], collection: 'users' } },
      payload,
    );
    const editable = await payload.findByID({
      collection: 'contests',
      id: contestId,
      req: artist,
      overrideAccess: false,
      depth: 0,
    });
    expect(editable.winnerUpload).toBe(second);
    expect(editable.artistComment).toBe('Твой голос остался с нами');
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { winnerUpload: null },
    });
  });
  it('prevents skipping or reversing the admin contest state machine', async () => {
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { status: 'closed' },
    });
    await expect(
      payload.update({
        collection: 'contests',
        id: contestId,
        overrideAccess: true,
        data: { status: 'voting' },
      }),
    ).rejects.toThrow();
  });
  it('queues and awards a first winner selected after the contest is closed exactly once', async () => {
    const jobs = () =>
      payload.db.drizzle.execute(
        sql`SELECT id FROM payload_jobs WHERE task_slug='fan-contest-notification' AND input->>'contestId'=${String(contestId)} AND input->>'stage'='closed'`,
      );
    const before = (await jobs()).rows.length;
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { winnerUpload: second },
    });
    expect((await jobs()).rows).toHaveLength(before + 1);
    const guest = await createLocalReq({}, payload);
    const closed = await payload.findByID({
      collection: 'contests',
      id: contestId,
      req: guest,
      overrideAccess: false,
      depth: 0,
    });
    expect(closed.winnerUpload).toBe(second);
    expect(closed.artistComment).toBe('Твой голос остался с нами');
    expect((await listContests('ru', new Headers(), 1, `contest-${run}`)).items[0]).toMatchObject({
      winnerUploadId: second,
      artistComment: 'Твой голос остался с нами',
    });
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { winnerUpload: second },
    });
    expect((await jobs()).rows).toHaveLength(before + 1);
    await notifyContest(payload, contestId, 'closed');
    await notifyContest(payload, contestId, 'closed');
    const badges = await payload.find({
      collection: 'badges',
      overrideAccess: true,
      depth: 0,
      where: { code: { equals: `contest-${contestId}-winner` } },
    });
    expect(badges.totalDocs).toBe(1);
    const badge = badges.docs[0];
    if (!badge) throw new Error('Missing contest winner badge');
    keep('badges', badge);
    const awards = await payload.find({
      collection: 'userBadges',
      overrideAccess: true,
      depth: 0,
      where: { badge: { equals: badge.id }, user: { equals: users[0]?.id ?? 0 } },
    });
    expect(awards.totalDocs).toBe(1);
    for (const award of awards.docs) keep('userBadges', award);
    expect(
      (
        await payload.find({
          collection: 'notifications',
          overrideAccess: true,
          where: { dedupeKey: { equals: `contest:${contestId}:closed:${users[0]?.id}` } },
        })
      ).totalDocs,
    ).toBe(1);
    await expect(
      payload.update({
        collection: 'contests',
        id: contestId,
        overrideAccess: true,
        data: { winnerUpload: null },
      }),
    ).rejects.toThrow();
  });
  it('revokes the legacy public Media route for pending and rejected fan files', async () => {
    const data = await sharp({
      create: { width: 4, height: 4, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    const media = keep(
      'media',
      await payload.create({
        collection: 'media',
        overrideAccess: true,
        data: { alt: 'Фото для проверки' },
        file: { data, name: `fan-legacy-${run}.png`, mimetype: 'image/png', size: data.length },
      }),
    );
    const upload = keep(
      'fanUploads',
      await payload.create({
        collection: 'fanUploads',
        overrideAccess: true,
        data: {
          author: users[0]?.id ?? 0,
          kind: 'image',
          source: 'upload',
          language: 'ru',
          status: 'pending',
          media: media.id,
        },
      }),
    );
    const guest = await createLocalReq({}, payload);
    const author = await createLocalReq({ user: users[0] }, payload);
    expect(
      (
        await payload.find({
          collection: 'media',
          req: guest,
          overrideAccess: false,
          where: { id: { equals: media.id } },
        })
      ).totalDocs,
    ).toBe(0);
    expect(
      (
        await payload.find({
          collection: 'media',
          req: author,
          overrideAccess: false,
          where: { id: { equals: media.id } },
        })
      ).totalDocs,
    ).toBe(1);
    await payload.update({
      collection: 'fanUploads',
      id: upload.id,
      overrideAccess: true,
      data: { status: 'approved' },
    });
    expect(
      (
        await payload.find({
          collection: 'media',
          req: guest,
          overrideAccess: false,
          where: { id: { equals: media.id } },
        })
      ).totalDocs,
    ).toBe(1);
    await payload.update({
      collection: 'fanUploads',
      id: upload.id,
      overrideAccess: true,
      data: { status: 'rejected', rejectedReason: 'Проверка прав' },
    });
    expect(
      (
        await payload.find({
          collection: 'media',
          req: guest,
          overrideAccess: false,
          where: { id: { equals: media.id } },
        })
      ).totalDocs,
    ).toBe(0);
  });
  it('protects pending records and prevents direct Local API voting after the deadline', async () => {
    await payload.update({
      collection: 'fanUploads',
      id: first,
      overrideAccess: true,
      data: { status: 'pending' },
    });
    const guest = await createLocalReq({}, payload);
    const author = await createLocalReq({ user: users[0] }, payload);
    expect(
      (
        await payload.find({
          collection: 'fanUploads',
          req: guest,
          overrideAccess: false,
          where: { id: { equals: first } },
        })
      ).totalDocs,
    ).toBe(0);
    expect(
      (
        await payload.find({
          collection: 'fanUploads',
          req: author,
          overrideAccess: false,
          where: { id: { equals: first } },
        })
      ).totalDocs,
    ).toBe(1);
    await payload.update({
      collection: 'contests',
      id: contestId,
      overrideAccess: true,
      data: { votingEndsAt: new Date(Date.now() - 1000).toISOString() },
    });
    await expect(voteContest({ contestId, uploadId: second }, actor(0))).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      payload.create({
        collection: 'contestVotes',
        req: author,
        overrideAccess: true,
        data: { contest: contestId, upload: second, user: users[0]?.id ?? 0 },
      }),
    ).rejects.toThrow();
  });
});
