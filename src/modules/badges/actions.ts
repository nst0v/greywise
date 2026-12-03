import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { emitDomainEvent } from '@/lib/events';
import { AuthError } from '@/modules/auth/errors';
import { forumTransaction } from '@/modules/forum/transaction';

const awardIdSchema = z.object({ awardId: z.number().int().positive() }).strict();
const pinsSchema = z
  .object({
    ids: z
      .array(z.number().int().positive())
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();
const privacySchema = z.object({ optOut: z.boolean() }).strict();
function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  return parsed.data;
}

export async function acknowledgeBadge(headers: Headers, input: unknown) {
  const { awardId } = parse(awardIdSchema, input);
  return forumTransaction(headers, async ({ user, db }) => {
    const result = await db.execute(sql`UPDATE user_badges SET notified_at=now(),updated_at=now()
      WHERE id=${awardId} AND user_id=${user.id} AND notified_at IS NULL AND revoked_at IS NULL RETURNING id`);
    return { claimed: result.rows.length === 1 };
  });
}

export async function pinBadges(headers: Headers, input: unknown) {
  const { ids } = parse(pinsSchema, input);
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    if (ids.length) {
      const owned = await payload.find({
        collection: 'userBadges',
        req,
        overrideAccess: false,
        depth: 0,
        limit: 3,
        where: { user: { equals: user.id }, id: { in: ids }, revokedAt: { exists: false } },
      });
      if (owned.totalDocs !== ids.length) throw new AuthError('validation', 400);
    }
    req.context.authInternal = true;
    await payload.update({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: false,
      depth: 0,
      data: {
        pinnedBadges: ids,
        ...(ids.length ? { privacy: { ...user.privacy, showBadges: true } } : {}),
      },
    });
    await db.execute(sql`UPDATE user_badges SET pinned_position=NULL WHERE user_id=${user.id}`);
    for (const [position, id] of ids.entries())
      await db.execute(
        sql`UPDATE user_badges SET pinned_position=${position} WHERE id=${id} AND user_id=${user.id}`,
      );
    return { ok: true as const, pinned: ids };
  });
}

export async function saveLeaderboardPrivacy(headers: Headers, input: unknown) {
  const { optOut } = parse(privacySchema, input);
  return forumTransaction(headers, async ({ payload, req, user }) => {
    await payload.update({
      collection: 'users',
      id: user.id,
      req,
      overrideAccess: false,
      depth: 0,
      data: { privacy: { ...user.privacy, leaderboardOptOut: optOut } },
    });
    return { ok: true as const };
  });
}

export async function recordDailyVisit(headers: Headers, input: unknown) {
  parse(z.object({}).strict(), input);
  return forumTransaction(headers, async ({ payload, req, user, db }) => {
    const occurredAt = new Date().toISOString();
    const day = occurredAt.slice(0, 10);
    if (!user.lastSeenAt || user.lastSeenAt.slice(0, 10) !== day) {
      await emitDomainEvent({
        type: 'DailyVisit',
        collection: 'users',
        id: user.id,
        operation: 'update',
        req,
        doc: {
          key: `${user.id}:DailyVisit:users:${day}`,
          userId: user.id,
          occurredAt,
          subjectId: day,
        },
      });
      await payload.jobs.queue({
        task: 'badge-source',
        req,
        overrideAccess: true,
        input: { collection: 'users', recordId: user.id, revoke: false, occurredAt },
      });
      await db.execute(sql`UPDATE users SET last_seen_at=${occurredAt} WHERE id=${user.id}`);
    }
    return { ok: true as const };
  });
}
