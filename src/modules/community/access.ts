import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { getEntitlementLevel, isAdmin, isOwner, isStaff } from '@/access';
import { isEnabled } from '@/config/features';
import { blockedAuthorConstraints } from '@/modules/account/safety-policy';

import type { Access, PayloadRequest, Where } from 'payload';

const adultConfirmed = (req: PayloadRequest) =>
  Boolean(req.user && Reflect.get(req.user, 'adultConfirmedAt'));

async function categoryConstraints(req: PayloadRequest, prefix: string): Promise<Where[]> {
  const level = await getEntitlementLevel(req);
  const constraints: Where[] = [
    { [`${prefix}_status`]: { equals: 'published' } },
    {
      or: [
        { [`${prefix}publishedAt`]: { exists: false } },
        { [`${prefix}publishedAt`]: { less_than_equal: new Date().toISOString() } },
      ],
    },
    {
      or: [
        { [`${prefix}minLevel`]: { exists: false } },
        { [`${prefix}minLevel`]: { less_than_equal: level } },
      ],
    },
  ];
  if (level < 1) constraints.push({ [`${prefix}isVipOnly`]: { equals: false } });
  if (!adultConfirmed(req)) constraints.push({ [`${prefix}isAdult`]: { equals: false } });
  return constraints;
}

export const readForumCategories: Access = async ({ req }) =>
  isStaff(req.user) || { and: await categoryConstraints(req, '') };

async function threadConstraints(req: PayloadRequest, prefix: string): Promise<Where[]> {
  const level = await getEntitlementLevel(req);
  return [
    ...blockedAuthorConstraints(req, `${prefix}author`),
    {
      or: [
        { [`${prefix}status`]: { equals: 'visible' } },
        ...(req.user ? [{ [`${prefix}author`]: { equals: req.user.id } }] : []),
      ],
    },
    { [`${prefix}linkedPublished`]: { not_equals: false } },
    {
      or: [
        { [`${prefix}minLevel`]: { exists: false } },
        { [`${prefix}minLevel`]: { less_than_equal: level } },
      ],
    },
    ...(level < 1 ? [{ [`${prefix}isVipOnly`]: { not_equals: true } }] : []),
    ...(!adultConfirmed(req) ? [{ [`${prefix}isAdult`]: { not_equals: true } }] : []),
    ...(await categoryConstraints(req, `${prefix}category.`)),
  ];
}
function disabledSourceConstraints(prefix: string): Where[] {
  return [
    ...Object.entries({
      videos: 'watch',
      tracks: 'music',
      events: 'events',
      posts: 'blog',
      news: 'blog',
      fanUploads: 'fanUploads',
    } as const).flatMap(([collection, feature]) =>
      isEnabled(feature)
        ? []
        : [
            {
              or: [
                { [`${prefix}linkedCollection`]: { exists: false } },
                { [`${prefix}linkedCollection`]: { not_equals: collection } },
              ],
            },
          ],
    ),
  ];
}

export const readThreads: Access = async ({ req }) => {
  const and = [
    ...disabledSourceConstraints(''),
    ...(isStaff(req.user) ? [] : await threadConstraints(req, '')),
  ];
  return and.length ? { and } : true;
};

export const readForumPosts: Access = async ({ req }) => {
  const and = [
    ...disabledSourceConstraints('thread.'),
    ...(isStaff(req.user)
      ? []
      : [
          ...blockedAuthorConstraints(req),
          {
            or: [
              { status: { equals: 'visible' } },
              ...(req.user ? [{ author: { equals: req.user.id } }] : []),
            ],
          },
          ...(await threadConstraints(req, 'thread.')),
        ]),
  ];
  return and.length ? { and } : true;
};

export const readFanUploads: Access = ({ req }): boolean | Where => {
  if (isStaff(req.user)) return true;
  const visible: Where[] = [
    { and: [{ status: { equals: 'approved' } }, { isAdult: { not_equals: true } }] },
    ...(req.user ? [{ author: { equals: req.user.id } }] : []),
  ];
  return {
    and: [...blockedAuthorConstraints(req), { deletedAt: { exists: false } }, { or: visible }],
  };
};

export const readBadges: Access = ({ req }) => {
  const where: Where = { and: [{ isActive: { equals: true } }, { isSecret: { equals: false } }] };
  return isStaff(req.user) || where;
};

export const readAnnouncements: Access = async ({ req }) => {
  if (isStaff(req.user)) return true;
  const now = new Date().toISOString();
  const audiences = ['all', ...(req.user ? ['fans'] : [])];
  const level = await getEntitlementLevel(req);
  if (level > 0) audiences.push('vip');
  const eligible: Where[] = [{ audience: { in: audiences } }];
  if (req.user) {
    if (req.user.city)
      eligible.push({
        and: [{ audience: { equals: 'city' } }, { city: { equals: req.user.city } }],
      });
    const followed: number[] = [];
    let lastId = 0;
    while (true) {
      const rows = await req.payload.db.drizzle.execute(
        sql`SELECT id,thread_id FROM thread_subscriptions WHERE user_id=${req.user.id} AND id>${lastId} ORDER BY id LIMIT 100`,
      );
      const subscriptions = z
        .array(z.object({ id: z.coerce.number(), thread_id: z.coerce.number() }))
        .parse(rows.rows);
      followed.push(...subscriptions.map((row) => row.thread_id));
      if (subscriptions.length < 100) break;
      lastId = subscriptions.at(-1)?.id ?? lastId;
    }
    if (followed.length)
      eligible.push({ and: [{ audience: { equals: 'thread' } }, { thread: { in: followed } }] });
  }
  const where: Where = {
    and: [
      { _status: { equals: 'published' } },
      { or: [{ publishedAt: { exists: false } }, { publishedAt: { less_than_equal: now } }] },
      { or: [{ minLevel: { exists: false } }, { minLevel: { less_than_equal: level } }] },
      { startsAt: { less_than_equal: now } },
      { or: [{ endsAt: { exists: false } }, { endsAt: { greater_than: now } }] },
      { or: eligible },
    ],
  };
  return where;
};

export const protectedCommunityField = {
  create: ({ req }: { req: PayloadRequest }) =>
    isStaff(req.user) ||
    req.context?.contentDiscussion === true ||
    req.context?.forumMutation === true ||
    req.context?.fanMutation === true,
  update: ({ req }: { req: PayloadRequest }) =>
    isStaff(req.user) || req.context?.forumMutation === true || req.context?.fanMutation === true,
};
export const adminCommunityField = {
  read: ({ req }: { req: PayloadRequest }) => isAdmin(req.user),
  create: ({ req }: { req: PayloadRequest }) => isAdmin(req.user),
  update: ({ req }: { req: PayloadRequest }) => isAdmin(req.user),
};

export function readSafetyRecord(ownerField: string): Access {
  return ({ req }) =>
    isStaff(req.user) ||
    (req.user && isOwner(req.user, req.user.id)
      ? { [ownerField]: { equals: req.user.id } }
      : false);
}

export const readModerationField = ({
  req,
  doc,
}: {
  req: PayloadRequest;
  doc?: Record<string, unknown>;
}) => isStaff(req.user) || isOwner(req.user, doc?.author);
