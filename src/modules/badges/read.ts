import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { unstable_cache } from 'next/cache';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { AuthError, requireUser } from '@/modules/auth/guards';
import { relationId } from '@/modules/public-content/sanitize';

import { clubTaskCards, currentActivity } from './checklists';
import { criterionProgress } from './evaluate';
import { badgeFactSchema, criteriaSchema } from './schemas';

import type { BadgeFact, Criterion } from './schemas';
import type { BadgeState, BadgeView, ChecklistItem } from './types';
import type { Locale } from '@/i18n/config';
import type { SitePolicy } from '@/modules/settings/policy';
import type { Payload, PayloadRequest } from 'payload';

async function readFacts(payload: Payload, req: PayloadRequest): Promise<BadgeFact[]> {
  const events: BadgeFact[] = [];
  if (req.user) {
    for (let page = 1; ; page++) {
      const rows = await payload.find({
        collection: 'badgeEvents',
        req,
        overrideAccess: false,
        depth: 0,
        page,
        limit: 100,
        sort: 'id',
        where: { user: { equals: req.user.id } },
      });
      for (const row of rows.docs) {
        const parsed = badgeFactSchema.safeParse({
          key: row.key,
          userId: req.user.id,
          type: row.type,
          subjectCollection: row.subjectCollection,
          subjectId: row.subjectId,
          occurredAt: row.occurredAt,
          revokedAt: row.revokedAt,
          ...(row.data && typeof row.data === 'object' && !Array.isArray(row.data)
            ? { data: row.data }
            : {}),
        });
        if (parsed.success) events.push(parsed.data);
      }
      if (!rows.hasNextPage) break;
    }
  }
  return events;
}

async function allPages<T>(read: (page: number) => Promise<{ docs: T[]; hasNextPage: boolean }>) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const rows = await read(page);
    items.push(...rows.docs);
    if (!rows.hasNextPage) return items;
  }
}

function measurable(criterion: Criterion): boolean {
  return (
    criterion.type === 'counter' ||
    criterion.type === 'streak' ||
    (criterion.type === 'composite' && criterion.allOf.every(measurable))
  );
}

async function catalog(payload: Payload, req: PayloadRequest, locale: Locale) {
  const user = req.user;
  const [definitions, awards, events] = await Promise.all([
    allPages((page) =>
      payload.find({
        collection: 'badges',
        req,
        // Secret entries are needed for the placeholders. Redact them before returning.
        overrideAccess: true,
        depth: 0,
        locale,
        page,
        limit: 100,
        sort: 'id',
        where: { isActive: { equals: true } },
        select: {
          code: true,
          title: true,
          description: true,
          rarity: true,
          criteria: true,
          isSecret: true,
        },
      }),
    ),
    user
      ? allPages((page) =>
          payload.find({
            collection: 'userBadges',
            req,
            overrideAccess: false,
            depth: 0,
            page,
            limit: 100,
            sort: 'id',
            select: { badge: true, notifiedAt: true },
            where: { user: { equals: user.id }, revokedAt: { exists: false } },
          }),
        )
      : [],
    readFacts(payload, req),
  ]);
  const owned = new Map(awards.map((award) => [relationId(award.badge), award]));
  const context = { now: new Date().toISOString(), xp: user?.xp ?? 0 };
  const pending = new Set<number>();
  const badges = definitions.map((badge): BadgeView => {
    const award = owned.get(badge.id);
    if (award && !award.notifiedAt) pending.add(award.id);
    const concealed = badge.isSecret && !award;
    const criterion = criteriaSchema.safeParse(badge.criteria);
    const progress =
      !concealed && criterion.success && measurable(criterion.data)
        ? criterionProgress(criterion.data, events, context)
        : null;
    return {
      id: badge.id,
      awardId: award?.id ?? null,
      code: concealed ? 'secret' : badge.code,
      title: concealed ? '' : badge.title,
      description: concealed ? '' : (badge.description ?? ''),
      rarity: badge.rarity,
      locked: !award,
      secret: Boolean(badge.isSecret),
      progress: progress ? { current: progress.current, target: progress.target } : null,
    };
  });
  return { badges, pending, events };
}
export async function getBadgeCatalog(locale: Locale, headers = new Headers()) {
  if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const active = user && !user.bannedAt && !user.deletedAt && !user.anonymizedAt ? user : undefined;
  const req = await createLocalReq({ user: active, locale, req: { headers } }, payload);
  return (await catalog(payload, req, locale)).badges;
}
async function readMemberBadges(headers: Headers, locale: Locale) {
  const { payload, user, req } = await requireUser(headers);
  const { badges, pending, events } = await catalog(payload, req, locale);
  const now = Date.now();
  const activity = currentActivity(events, now);
  const { completed } = activity;
  const checklist: ChecklistItem[] = [
    { key: 'avatar', complete: Boolean(user.avatar), href: `/${locale}/account` },
    { key: 'interests', complete: Boolean(user.interests?.length), href: `/${locale}/account` },
    { key: 'reaction', complete: completed.has('ReactionGiven'), href: `/${locale}/community` },
    { key: 'post', complete: completed.has('PostCreated'), href: `/${locale}/community` },
    { key: 'fanCam', complete: completed.has('FanCamCreated'), href: `/${locale}/fans/cam` },
  ];
  const state: BadgeState = {
    badges,
    xp: user.xp ?? 0,
    pendingUnlocks: badges.filter((badge) => badge.awardId !== null && pending.has(badge.awardId)),
    pinned: (user.pinnedBadges ?? [])
      .map(relationId)
      .filter(
        (id): id is number => id !== undefined && badges.some((badge) => badge.awardId === id),
      ),
    checklist,
    leaderboardOptOut: user.privacy?.leaderboardOptOut ?? false,
    firstWeek: now - Date.parse(user.createdAt) < 7 * 86400000,
  };
  return { state, activity };
}

export async function getBadgeState(headers: Headers, locale: Locale): Promise<BadgeState> {
  return (await readMemberBadges(headers, locale)).state;
}

export async function getFanHubBadges(
  headers: Headers,
  locale: Locale,
  features: SitePolicy['features'],
) {
  const { state, activity } = await readMemberBadges(headers, locale);
  return { ...state, tasks: clubTaskCards(state, activity, features, locale) };
}

const leaderboardRow = z.object({
  id: z.number(),
  nickname: z.string(),
  xp: z.coerce.number(),
  publicProfile: z.boolean().nullable(),
});
export async function getLeaderboard(locale: Locale, period: 'weekly' | 'allTime' = 'weekly') {
  const payload = await getPayloadClient();
  const now = new Date();
  const monday = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - ((now.getUTCDay() + 6) % 7),
    ),
  );
  const periodFilter =
    period === 'weekly' ? sql`AND x.occurred_at >= ${monday.toISOString()}` : sql``;
  const result = await payload.db.drizzle.execute(sql`
    SELECT u.id, u.nickname, u.privacy_public_profile AS "publicProfile", coalesce(sum(x.amount),0)::int AS xp
    FROM users u JOIN xp_events x ON x.user_id=u.id AND x.revoked_at IS NULL ${periodFilter}
    WHERE coalesce(u.privacy_hide_activity,false)=false AND coalesce(u.privacy_leaderboard_opt_out,false)=false AND u.deleted_at IS NULL AND u.banned_at IS NULL AND u.anonymized_at IS NULL
    GROUP BY u.id HAVING sum(x.amount)>0 ORDER BY xp DESC,u.member_number ASC LIMIT 50
  `);
  return leaderboardRow
    .array()
    .parse(result.rows)
    .map((row, index) => ({
      rank: index + 1,
      nickname: row.nickname,
      xp: row.xp,
      href: row.publicProfile ? `/${locale}/fans/${row.nickname}` : null,
    }));
}

export const getFanHubCounters = unstable_cache(
  async () => {
    const payload = await getPayloadClient();
    const result = await payload.db.drizzle.execute(sql`
    SELECT (SELECT count(*)::int FROM users WHERE deleted_at IS NULL AND banned_at IS NULL AND anonymized_at IS NULL AND EXISTS (SELECT 1 FROM users_roles r WHERE r.parent_id=users.id AND r.value IN ('fan','vip'))) AS fans,
    (SELECT count(*)::int FROM fan_uploads f JOIN users u ON u.id=f.author_id WHERE f.status='approved' AND f.deleted_at IS NULL AND coalesce(f.is_adult,false)=false AND f.kind='video' AND u.deleted_at IS NULL AND u.banned_at IS NULL AND u.anonymized_at IS NULL) AS videos,
    (SELECT count(*)::int FROM (SELECT f.city FROM fan_uploads f JOIN users u ON u.id=f.author_id WHERE f.status='approved' AND f.deleted_at IS NULL AND coalesce(f.is_adult,false)=false AND f.city_opt_in=true AND f.city IS NOT NULL AND u.deleted_at IS NULL AND u.banned_at IS NULL AND u.anonymized_at IS NULL GROUP BY f.city HAVING count(DISTINCT f.author_id)>=3) c) AS cities,
    (SELECT count(*)::int FROM event_attendance a JOIN users u ON u.id=a.user_id WHERE a.type='attended' AND a.verified_at IS NOT NULL AND u.deleted_at IS NULL AND u.banned_at IS NULL AND u.anonymized_at IS NULL) AS concerts
  `);
    return z
      .object({ fans: z.number(), videos: z.number(), cities: z.number(), concerts: z.number() })
      .parse(result.rows[0]);
  },
  ['fan-hub-counters'],
  { revalidate: 300 },
);
