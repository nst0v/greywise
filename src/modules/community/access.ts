import { getEntitlementLevel, isAdmin, isOwner, isStaff } from '@/access';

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

export const readThreads: Access = async ({ req }) =>
  isStaff(req.user) || {
    and: [{ deletedAt: { exists: false } }, ...(await categoryConstraints(req, 'category.'))],
  };

export const readForumPosts: Access = async ({ req }) =>
  isStaff(req.user) || {
    and: [
      { status: { equals: 'visible' } },
      { deletedAt: { exists: false } },
      { 'thread.deletedAt': { exists: false } },
      ...(await categoryConstraints(req, 'thread.category.')),
    ],
  };

export const readFanUploads: Access = ({ req }) =>
  isStaff(req.user) || { status: { equals: 'approved' } };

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
  const where: Where = {
    and: [
      { _status: { equals: 'published' } },
      { or: [{ publishedAt: { exists: false } }, { publishedAt: { less_than_equal: now } }] },
      { or: [{ minLevel: { exists: false } }, { minLevel: { less_than_equal: level } }] },
      { startsAt: { less_than_equal: now } },
      { or: [{ endsAt: { exists: false } }, { endsAt: { greater_than: now } }] },
      { audience: { in: audiences } },
    ],
  };
  return where;
};

export const protectedCommunityField = {
  create: ({ req }: { req: PayloadRequest }) =>
    isStaff(req.user) || req.context?.contentDiscussion === true,
  update: ({ req }: { req: PayloadRequest }) => isStaff(req.user),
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
