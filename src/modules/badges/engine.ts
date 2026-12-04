import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { criterionProgress } from './evaluate';
import { badgeInputSchema, criteriaSchema } from './schemas';
import { badgeTransaction, readBadgeFacts } from './store';
import { allocateXp } from './xp';

import type { BadgeInput } from './schemas';
import type { BadgeDb } from './store';
import type { Payload, PayloadRequest } from 'payload';

const userRowSchema = z.object({
  id: z.coerce.number(),
  memberNumber: z.coerce.number().nullable(),
  deletedAt: z.unknown().nullable(),
  bannedAt: z.unknown().nullable(),
  anonymizedAt: z.unknown().nullable(),
});
async function purchaseRank(db: BadgeDb, userId: number) {
  await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('fan-purchase-number'))`);
  const previous = await db.execute(sql`SELECT data->>'purchaseRank' AS rank FROM badge_events
    WHERE user_id=${userId} AND type IN ('SubscriptionActivated','CoursePurchased') AND data->>'purchaseRank' IS NOT NULL
    ORDER BY id LIMIT 1`);
  if (previous.rows.length)
    return z.object({ rank: z.coerce.number().int().positive() }).parse(previous.rows[0]).rank;
  const next = await db.execute(sql`SELECT nextval('fan_purchase_number_seq') AS rank`);
  return z.object({ rank: z.coerce.number().int().positive() }).parse(next.rows[0]).rank;
}
async function syncAwards(
  db: BadgeDb,
  userId: number,
  now: string,
  registrationRank: number | undefined,
  req: PayloadRequest,
) {
  const facts = await readBadgeFacts(db, userId);
  const allocations = allocateXp(facts);
  const byKey = new Map(facts.map((fact) => [fact.key, fact]));
  for (const item of allocations) {
    const fact = byKey.get(item.key);
    if (!fact) continue;
    await db.execute(sql`INSERT INTO xp_events (user_id,type,amount,event_key,occurred_at,revoked_at,created_at,updated_at)
      VALUES (${userId},${item.type},${item.amount},${item.key},${fact.occurredAt},${fact.revokedAt ?? null},${fact.occurredAt},${now})
      ON CONFLICT(event_key) DO UPDATE SET amount=excluded.amount,revoked_at=excluded.revoked_at,updated_at=excluded.updated_at`);
  }
  const xpResult =
    await db.execute(sql`UPDATE users SET xp=coalesce((SELECT sum(amount) FROM xp_events WHERE user_id=${userId} AND revoked_at IS NULL),0),
    updated_at=${now} WHERE id=${userId} RETURNING xp`);
  const xp = z.object({ xp: z.coerce.number().int().nonnegative() }).parse(xpResult.rows[0]).xp;
  await db.execute(
    sql`UPDATE users SET level=CASE WHEN xp>=2000 THEN 4 WHEN xp>=500 THEN 3 WHEN xp>=100 THEN 2 ELSE 1 END WHERE id=${userId}`,
  );
  const purchaseRank = facts
    .filter(
      (fact) => !fact.revokedAt && ['SubscriptionActivated', 'CoursePurchased'].includes(fact.type),
    )
    .map((fact) => fact.data?.purchaseRank)
    .filter((rank): rank is number => typeof rank === 'number')
    .sort((a, b) => a - b)[0];
  let after = 0;
  for (;;) {
    const result = await db.execute(
      sql`SELECT b.id,b.criteria,a.awarded_at AS "awardedAt" FROM badges b
      LEFT JOIN user_badges a ON a.badge_id=b.id AND a.user_id=${userId} AND a.source_key='engine' AND a.revoked_at IS NULL
      WHERE b.id>${after} AND b.is_active=true ORDER BY b.id LIMIT 100`,
    );
    const rows = z
      .array(
        z.object({
          id: z.coerce.number().int(),
          criteria: z.unknown(),
          awardedAt: z.coerce.date().nullable(),
        }),
      )
      .parse(result.rows);
    for (const badge of rows) {
      after = badge.id;
      const criterion = criteriaSchema.safeParse(badge.criteria);
      if (!criterion.success || criterion.data.type === 'manual') continue;
      const context = {
        now,
        xp,
        registrationRank,
        purchaseRank,
      };
      const earned =
        criterionProgress(criterion.data, facts, context).complete ||
        Boolean(
          badge.awardedAt &&
          criterionProgress(criterion.data, facts, {
            ...context,
            now: badge.awardedAt.toISOString(),
          }).complete,
        );
      if (earned) {
        const granted =
          await db.execute(sql`INSERT INTO user_badges (badge_id,user_id,awarded_at,source_key,created_at,updated_at)
          VALUES (${badge.id},${userId},${now},'engine',${now},${now})
          ON CONFLICT(badge_id,user_id) DO UPDATE SET revoked_at=NULL,updated_at=excluded.updated_at
          WHERE user_badges.source_key='engine' RETURNING id`);
        if (!badge.awardedAt) {
          const award = z
            .object({ id: z.coerce.number().int().positive() })
            .safeParse(granted.rows[0]);
          if (award.success) {
            const { queueUniqueNotification } = await import('@/modules/notifications/producers');
            await queueUniqueNotification(
              req.payload,
              userId,
              'badge',
              `badge:${award.data.id}`,
              { awardId: award.data.id, href: '/fans/badges' },
              req,
            );
          }
        }
      } else {
        await db.execute(sql`UPDATE user_badges SET revoked_at=coalesce(revoked_at,${now}),pinned_position=NULL,updated_at=${now}
          WHERE badge_id=${badge.id} AND user_id=${userId} AND source_key='engine' AND revoked_at IS NULL`);
      }
    }
    if (rows.length < 100) break;
  }
  return { xp };
}

export async function processBadgeEvent(
  payload: Payload,
  input: BadgeInput,
  existing?: PayloadRequest,
) {
  const event = badgeInputSchema.parse(input);
  return badgeTransaction(
    payload,
    event.userId,
    async (req, db) => {
      const result = await db.execute(
        sql`SELECT id,member_number AS "memberNumber",deleted_at AS "deletedAt",banned_at AS "bannedAt",anonymized_at AS "anonymizedAt" FROM users WHERE id=${event.userId}`,
      );
      if (!result.rows.length) return { xp: 0 };
      const user = userRowSchema.parse(result.rows[0]);
      if (event.operation === 'grant' && (user.deletedAt || user.bannedAt || user.anonymizedAt))
        return { xp: 0 };
      if (event.type === 'ReactionReceived' && event.actorId === event.userId) return { xp: 0 };
      if (event.operation === 'grant') {
        const tombstones =
          await db.execute(sql`SELECT id FROM badge_events WHERE type='SourceRevoked' AND
          ((subject_collection=${event.subjectCollection} AND subject_id=${String(event.data?.sourceId ?? event.subjectId)})
          OR (subject_collection=${String(event.data?.targetCollection ?? '')} AND subject_id=${String(event.data?.targetId ?? '')})
          OR (subject_collection='threads' AND subject_id=${String(event.data?.threadId ?? '')})
          OR (subject_collection='posts_forum' AND ${JSON.stringify(event.data?.postIds ?? [])}::jsonb ? subject_id)
          OR (subject_collection='threads' AND ${JSON.stringify(event.data?.threadIds ?? [])}::jsonb ? subject_id)) LIMIT 1`);
        if (tombstones.rows.length) return { xp: 0 };
      }

      const revokedAt =
        event.operation === 'revoke'
          ? (event.revokedAt ?? event.occurredAt)
          : (event.revokedAt ?? null);
      const data = JSON.stringify({
        ...event.data,
        ...(['SubscriptionActivated', 'CoursePurchased'].includes(event.type) &&
        event.operation === 'grant'
          ? { purchaseRank: await purchaseRank(db, event.userId) }
          : {}),
        ...(event.actorId ? { actorId: event.actorId } : {}),
      });
      await db.execute(sql`INSERT INTO badge_events (user_id,key,type,subject_collection,subject_id,occurred_at,revoked_at,data,created_at,updated_at)
      VALUES (${event.userId},${event.key},${event.type},${event.subjectCollection},${event.subjectId},${event.occurredAt},${revokedAt},${data}::jsonb,${event.occurredAt},${event.occurredAt})
      ON CONFLICT(key) DO UPDATE SET revoked_at=CASE WHEN excluded.revoked_at IS NOT NULL THEN coalesce(badge_events.revoked_at,excluded.revoked_at) ELSE badge_events.revoked_at END`);
      return syncAwards(db, event.userId, event.occurredAt, user.memberNumber ?? undefined, req);
    },
    existing,
  );
}

export async function reevaluateBadges(
  payload: Payload,
  userId: number,
  now = new Date().toISOString(),
) {
  return badgeTransaction(payload, userId, async (req, db) => {
    const result = await db.execute(
      sql`SELECT member_number AS "memberNumber" FROM users WHERE id=${userId}`,
    );
    const user = z.object({ memberNumber: z.coerce.number().nullable() }).parse(result.rows[0]);
    return syncAwards(db, userId, now, user.memberNumber ?? undefined, req);
  });
}

export async function revokeBadgeSubject(
  payload: Payload,
  collection: string,
  id: number | string,
  now = new Date().toISOString(),
  ownerId?: number,
) {
  if (ownerId)
    await badgeTransaction(payload, ownerId, async (req, db) => {
      await db.execute(sql`INSERT INTO badge_events (user_id,key,type,subject_collection,subject_id,occurred_at,revoked_at,created_at,updated_at)
      SELECT id,${`source-revoked:${collection}:${id}`},'SourceRevoked',${collection},${String(id)},${now}::timestamptz,${now}::timestamptz,${now}::timestamptz,${now}::timestamptz FROM users WHERE id=${ownerId} ON CONFLICT(key) DO NOTHING`);
    });
  let after = 0;
  for (;;) {
    const result = await payload.db.drizzle
      .execute(sql`SELECT DISTINCT user_id AS id FROM badge_events
      WHERE user_id>${after} AND revoked_at IS NULL AND ((subject_collection=${collection} AND (subject_id=${String(id)} OR data->>'sourceId'=${String(id)}))
      OR (data->>'targetCollection'=${collection} AND data->>'targetId'=${String(id)})
      OR (${collection}='threads' AND data->>'threadId'=${String(id)})
      OR (${collection}='posts_forum' AND data->'postIds' ? ${String(id)})
      OR (${collection}='threads' AND data->'threadIds' ? ${String(id)})) ORDER BY user_id LIMIT 100`);
    const users = z.array(z.object({ id: z.coerce.number().int().positive() })).parse(result.rows);
    for (const user of users) {
      after = user.id;
      await badgeTransaction(payload, user.id, async (req, db) => {
        await db.execute(sql`UPDATE badge_events SET revoked_at=${now},updated_at=${now} WHERE user_id=${user.id} AND revoked_at IS NULL
          AND ((subject_collection=${collection} AND (subject_id=${String(id)} OR data->>'sourceId'=${String(id)})) OR (data->>'targetCollection'=${collection} AND data->>'targetId'=${String(id)})
          OR (${collection}='threads' AND data->>'threadId'=${String(id)})
          OR (${collection}='posts_forum' AND data->'postIds' ? ${String(id)})
          OR (${collection}='threads' AND data->'threadIds' ? ${String(id)}))`);
        const rankResult = await db.execute(
          sql`SELECT member_number AS rank FROM users WHERE id=${user.id}`,
        );
        const rank = z
          .object({ rank: z.coerce.number().nullable() })
          .parse(rankResult.rows[0]).rank;
        await syncAwards(db, user.id, now, rank ?? undefined, req);
      });
    }
    if (users.length < 100) break;
  }
}
