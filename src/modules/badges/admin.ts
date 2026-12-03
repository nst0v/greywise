import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { requireRole } from '@/modules/auth/guards';
import { forumTransaction as badgeTransaction } from '@/modules/forum/transaction';

const awardSchema = z
  .object({
    badgeId: z.number().int().positive(),
    userId: z.number().int().positive(),
    action: z.enum(['award', 'revoke']),
  })
  .strict();
const leaderboardSchema = z.object({ period: z.enum(['weekly', 'all']).default('all') }).strict();

export async function manualBadgeAward(headers: Headers, input: unknown) {
  const parsed = awardSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const data = parsed.data;
  return badgeTransaction(headers, async ({ payload, req, user, db }) => {
    if (!isEditor(user)) throw new AuthError('forbidden', 403);
    await db.execute(sql`SELECT id FROM users WHERE id=${data.userId} FOR UPDATE`);
    const recipient = await payload.findByID({
      collection: 'users',
      id: data.userId,
      req,
      overrideAccess: true,
      depth: 0,
      select: { bannedAt: true, deletedAt: true, anonymizedAt: true },
    });
    if (recipient.deletedAt || recipient.anonymizedAt || recipient.bannedAt)
      throw new AuthError('validation', 400);
    const badge = await payload.findByID({
      collection: 'badges',
      id: data.badgeId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (!badge.isActive && data.action === 'award') throw new AuthError('validation', 400);
    const awards = await payload.find({
      collection: 'userBadges',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { user: { equals: data.userId }, badge: { equals: data.badgeId } },
    });
    const prior = awards.docs[0];
    if (prior) {
      await payload.update({
        collection: 'userBadges',
        id: prior.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          revokedAt: data.action === 'revoke' ? new Date().toISOString() : null,
          awardedBy: user.id,
          sourceKey: 'manual',
          ...(data.action === 'revoke' ? { pinnedPosition: null } : {}),
        },
      });
      return { ok: true as const, action: data.action, awardId: prior.id };
    }
    if (data.action === 'revoke') return { ok: true as const, action: data.action, awardId: null };
    const award = await payload.create({
      collection: 'userBadges',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        user: data.userId,
        badge: data.badgeId,
        awardedBy: user.id,
        awardedAt: new Date().toISOString(),
        sourceKey: 'manual',
      },
    });
    return { ok: true as const, action: data.action, awardId: award.id };
  });
}

const leaderboardRow = z.object({
  id: z.coerce.number().int().positive(),
  nickname: z.string(),
  xp: z.coerce.number().int().nonnegative(),
  memberNumber: z.coerce.number().nullable(),
});
export async function getAdminLeaderboard(headers: Headers, input: unknown) {
  const parsed = leaderboardSchema.safeParse(input);
  if (!parsed.success) throw new AuthError('validation', 400);
  const { payload } = await requireRole(headers, ['artist', 'admin']);
  const scores =
    parsed.data.period === 'weekly'
      ? sql`SELECT u.id,u.nickname,coalesce(sum(x.amount),0)::int AS xp,u.member_number AS "memberNumber"
        FROM users u JOIN xp_events x ON x.user_id=u.id
        WHERE u.banned_at IS NULL AND u.deleted_at IS NULL AND u.anonymized_at IS NULL
          AND x.revoked_at IS NULL AND x.occurred_at >= date_trunc('week',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
        GROUP BY u.id ORDER BY xp DESC,u.member_number ASC NULLS LAST,u.id ASC LIMIT 50`
      : sql`SELECT id,nickname,xp,member_number AS "memberNumber" FROM users
        WHERE banned_at IS NULL AND deleted_at IS NULL AND anonymized_at IS NULL
        ORDER BY xp DESC,member_number ASC NULLS LAST,id ASC LIMIT 50`;
  const result = await payload.db.drizzle.execute(scores);
  return { rows: z.array(leaderboardRow).parse(result.rows) };
}

const adminOptionsSchema = z
  .object({
    query: z.string().trim().max(80).default(''),
    locale: z.enum(['ru', 'uk']).default('ru'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export async function getBadgeAdminOptions(headers: Headers, input: unknown) {
  const data = adminOptionsSchema.safeParse(input);
  if (!data.success) throw new AuthError('validation', 400);
  const { payload, req } = await requireRole(headers, ['artist', 'admin']);
  const [users, badges, events] = await Promise.all([
    payload.find({
      collection: 'users',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 50,
      page: data.data.page,
      sort: 'nickname',
      select: { nickname: true },
      where: {
        nickname: { contains: data.data.query },
        deletedAt: { exists: false },
        anonymizedAt: { exists: false },
        bannedAt: { exists: false },
      },
    }),
    payload.find({
      collection: 'badges',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 100,
      locale: data.data.locale,
      sort: 'title',
      select: { title: true },
      where: { isActive: { equals: true } },
    }),
    payload.find({
      collection: 'events',
      req,
      overrideAccess: false,
      depth: 0,
      limit: 100,
      locale: data.data.locale,
      sort: '-startsAt',
      select: { title: true },
    }),
  ]);
  return {
    users: users.docs.map(({ id, nickname }) => ({ id, nickname })),
    badges: badges.docs
      .filter(({ title }) => typeof title === 'string' && title.trim())
      .map(({ id, title }) => ({ id, title })),
    events: events.docs
      .filter(({ title }) => typeof title === 'string' && title.trim())
      .map(({ id, title }) => ({ id, title })),
    hasNextPage: users.hasNextPage,
  };
}
