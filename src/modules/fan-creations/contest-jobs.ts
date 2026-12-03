import { sql } from '@payloadcms/db-postgres';
import { createTranslator } from 'next-intl';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { getCatalog } from '@/i18n/messages';
import { onDomainEvent } from '@/lib/events';

import { canonicalContestStatus } from './contest-policy';

import type { Locale } from '@/i18n/config';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, TaskConfig } from 'payload';

async function fanCopy(locale: Locale) {
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['fans']),
    namespace: 'fans',
  });
  return {
    winnerBadgeTitle: t('winnerBadgeTitle'),
    monthBadgeTitle: t('monthBadgeTitle'),
    submissions: t('notifications.contestSubmissions'),
    voting: t('notifications.contestVoting'),
    closed: t('notifications.contestClosed'),
    fanOfMonth: t('notifications.fanOfMonth'),
  };
}

function relationId(value: number | { id: number }): number;
function relationId(value: unknown): number | undefined;
function relationId(value: unknown): number | undefined {
  const id: unknown = value && typeof value === 'object' ? Reflect.get(value, 'id') : value;
  return typeof id === 'number' ? id : undefined;
}
let registered = false;
export function registerFanContestListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.type !== 'record.changed') return;
    if (event.collection === 'fanOfMonth') {
      const startsAt = new Date(`${String(event.doc.month)}-01T00:00:00.000Z`);
      await event.req.payload.jobs.queue({
        task: 'fan-month-award',
        input: { recordId: Number(event.id) },
        ...(startsAt.getTime() > Date.now() ? { waitUntil: startsAt } : {}),
        req: event.req,
        overrideAccess: true,
      });
      return;
    }
    if (event.collection !== 'contests') return;
    const stage = canonicalContestStatus(String(event.doc.status));
    const previousStage = canonicalContestStatus(String(event.previousDoc?.status));
    const winnerChanged =
      stage === 'closed' &&
      relationId(event.doc.winnerUpload) !== relationId(event.previousDoc?.winnerUpload);
    if (
      event.doc._status !== 'published' ||
      (stage === previousStage && event.previousDoc?._status === 'published' && !winnerChanged) ||
      !['submissions', 'voting', 'closed'].includes(stage)
    )
      return;
    await event.req.payload.jobs.queue({
      task: 'fan-contest-notification',
      input: { contestId: Number(event.id), stage },
      req: event.req,
      overrideAccess: true,
    });
  });
}

export const fanContestTasks: TaskConfig[] = [
  {
    slug: 'fan-month-award',
    retries: 5,
    inputSchema: [
      {
        name: 'recordId',
        type: 'number',
        required: true,
        label: { ru: 'Герой месяца', uk: 'Герой місяця' },
      },
    ],
    handler: async ({ input, req }) => {
      const { recordId } = z.object({ recordId: z.number().int().positive() }).parse(input);
      await awardFanOfMonth(req.payload, recordId);
      return { output: {} };
    },
  },
  {
    slug: 'fan-contest-notification',
    retries: { attempts: 5, backoff: { type: 'exponential', delay: 5000 } },
    inputSchema: [
      {
        name: 'contestId',
        type: 'number',
        required: true,
        label: { ru: 'Конкурс', uk: 'Конкурс' },
      },
      { name: 'stage', type: 'text', required: true, label: { ru: 'Этап', uk: 'Етап' } },
    ],
    handler: async ({ input, req }) => {
      const data = z
        .object({
          contestId: z.number().int().positive(),
          stage: z.enum(['submissions', 'voting', 'closed']),
        })
        .parse(input);
      await notifyContest(req.payload, data.contestId, data.stage);
      return { output: {} };
    },
  },
];

export async function notifyContest(
  payload: Payload,
  contestId: number,
  stage: 'submissions' | 'voting' | 'closed',
) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Contest notifications require a transaction.');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Missing contest notification transaction.');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`contest-notification:${contestId}:${stage}`}))`,
    );
    const req = await createLocalReq({ req: { transactionID } }, payload);
    const contests = await payload.find({
      collection: 'contests',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 1,
      where: { id: { equals: contestId } },
    });
    const contest = contests.docs[0];
    if (contest) {
      if (
        stage === 'closed' &&
        canonicalContestStatus(contest.status) === 'closed' &&
        contest.winnerUpload
      ) {
        const winner = await payload.findByID({
          collection: 'fanUploads',
          id: relationId(contest.winnerUpload),
          req,
          overrideAccess: true,
          depth: 0,
        });
        if (winner.status === 'approved' && !winner.deletedAt) {
          let badgeId = contest.winnerBadge ? relationId(contest.winnerBadge) : undefined;
          if (!badgeId) {
            const badges = await payload.find({
              collection: 'badges',
              req,
              overrideAccess: true,
              depth: 0,
              limit: 1,
              where: { code: { equals: `contest-${contest.id}-winner` } },
            });
            badgeId = badges.docs[0]?.id;
            if (!badgeId) {
              const badge = await payload.create({
                collection: 'badges',
                req,
                overrideAccess: true,
                depth: 0,
                locale: 'ru',
                data: {
                  code: `contest-${contest.id}-winner`,
                  title: (await fanCopy('ru')).winnerBadgeTitle,
                  rarity: 'rare',
                  isActive: true,
                },
              });
              await payload.update({
                collection: 'badges',
                id: badge.id,
                req,
                overrideAccess: true,
                locale: 'uk',
                data: { title: (await fanCopy('uk')).winnerBadgeTitle },
              });
              badgeId = badge.id;
            }
          }
          const userId = relationId(winner.author);
          const awards = await payload.find({
            collection: 'userBadges',
            req,
            overrideAccess: true,
            depth: 0,
            limit: 1,
            where: { badge: { equals: badgeId }, user: { equals: userId } },
          });
          if (!awards.totalDocs)
            await payload.create({
              collection: 'userBadges',
              req,
              overrideAccess: true,
              depth: 0,
              data: { badge: badgeId, user: userId, awardedAt: new Date().toISOString() },
            });
        }
      }
      for (let page = 1; ; page++) {
        const users = await payload.find({
          collection: 'users',
          req,
          overrideAccess: true,
          depth: 0,
          page,
          limit: 100,
          where: {
            bannedAt: { exists: false },
            deletedAt: { exists: false },
            anonymizedAt: { exists: false },
          },
          select: { locale: true },
        });
        const keys = users.docs.map((user) => `contest:${contest.id}:${stage}:${user.id}`);
        const previous = await payload.find({
          collection: 'notifications',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 100,
          where: { dedupeKey: { in: keys } },
          select: { dedupeKey: true },
        });
        const preferences = await payload.find({
          collection: 'notificationPrefs',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 100,
          where: {
            user: { in: users.docs.map((user) => user.id) },
            channel: { equals: 'inApp' },
            type: { equals: 'announcement' },
          },
          select: { user: true, enabled: true },
        });
        const seen = new Set(previous.docs.map((notification) => notification.dedupeKey));
        const optedOut = new Set(
          preferences.docs
            .filter((preference) => !preference.enabled)
            .map((preference) => relationId(preference.user)),
        );
        for (const user of users.docs) {
          const dedupeKey = `contest:${contest.id}:${stage}:${user.id}`;
          const messages = await fanCopy(user.locale);
          if (!seen.has(dedupeKey) && !optedOut.has(user.id))
            await payload.create({
              collection: 'notifications',
              req,
              overrideAccess: true,
              depth: 0,
              data: {
                user: user.id,
                type: 'announcement',
                groupKey: `contest:${contest.id}`,
                dedupeKey,
                payload: {
                  kind: 'fanContest',
                  stage,
                  contestId: contest.id,
                  locale: user.locale,
                  title: messages[stage],
                  href: `/${user.locale}/fans/contests?contest=${contest.id}`,
                },
              },
            });
        }
        if (!users.hasNextPage) break;
      }
    }
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

export async function awardFanOfMonth(payload: Payload, recordId: number) {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Monthly badges require a transaction.');
  try {
    const session = payload.db.sessions?.[String(transactionID)];
    if (!session) throw new Error('Missing monthly badge transaction.');
    const db = session.db as Pick<PostgresAdapter['drizzle'], 'execute'>;
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`fan-month-award:${recordId}`}))`);
    const req = await createLocalReq({ req: { transactionID } }, payload);
    const records = await payload.find({
      collection: 'fanOfMonth',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: {
        id: { equals: recordId },
        month: { less_than_equal: new Date().toISOString().slice(0, 7) },
      },
    });
    const record = records.docs[0];
    if (record) {
      const user = await payload.findByID({
        collection: 'users',
        id: relationId(record.user),
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (!user.deletedAt && !user.bannedAt && !user.anonymizedAt) {
        const { processBadgeEvent } = await import('@/modules/badges/engine');
        await processBadgeEvent(
          payload,
          {
            key: `${user.id}:FanOfMonth:fanOfMonth:${record.id}`,
            type: 'FanOfMonth',
            userId: user.id,
            subjectCollection: 'fanOfMonth',
            subjectId: String(record.id),
            occurredAt: `${record.month}-01T00:00:00.000Z`,
            data: { sourceId: String(record.id) },
          },
          req,
        );
        const code = `fan-of-month-${record.month}`;
        const badges = await payload.find({
          collection: 'badges',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { code: { equals: code } },
        });
        let badgeId = badges.docs[0]?.id;
        if (!badgeId) {
          const badge = await payload.create({
            collection: 'badges',
            req,
            overrideAccess: true,
            depth: 0,
            locale: 'ru',
            data: {
              code,
              title: (await fanCopy('ru')).monthBadgeTitle,
              rarity: 'rare',
              isActive: true,
            },
          });
          await payload.update({
            collection: 'badges',
            id: badge.id,
            req,
            overrideAccess: true,
            locale: 'uk',
            data: { title: (await fanCopy('uk')).monthBadgeTitle },
          });
          badgeId = badge.id;
        }
        await payload.delete({
          collection: 'userBadges',
          req,
          overrideAccess: true,
          where: { badge: { equals: badgeId }, user: { not_equals: user.id } },
        });
        const awards = await payload.find({
          collection: 'userBadges',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { badge: { equals: badgeId }, user: { equals: user.id } },
        });
        if (!awards.totalDocs)
          await payload.create({
            collection: 'userBadges',
            req,
            overrideAccess: true,
            depth: 0,
            data: { badge: badgeId, user: user.id, awardedAt: new Date().toISOString() },
          });
        const dedupeKey = `fan-of-month:${record.month}:${user.id}`;
        const prior = await payload.find({
          collection: 'notifications',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { dedupeKey: { equals: dedupeKey } },
        });
        if (!prior.totalDocs)
          await payload.create({
            collection: 'notifications',
            req,
            overrideAccess: true,
            depth: 0,
            data: {
              user: user.id,
              type: 'badge',
              dedupeKey,
              groupKey: code,
              payload: {
                kind: 'fanOfMonth',
                locale: user.locale,
                title: (await fanCopy(user.locale)).fanOfMonth,
                href: `/${user.locale}/fans/of-the-month`,
              },
            },
          });
      }
    }
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
