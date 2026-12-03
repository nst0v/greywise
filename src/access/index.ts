import { z } from 'zod';

import { roles } from '@/modules/schema/constants';

import type { Role } from '@/modules/schema/constants';
import type { Access, CollectionConfig, PayloadRequest, Where } from 'payload';

const identity = z.object({
  id: z.union([z.number(), z.string()]),
  roles: z.array(z.enum(roles)),
  bannedAt: z.string().nullish(),
  deletedAt: z.string().nullish(),
});

export function hasRole(user: unknown, allowed: readonly Role[] | Role): boolean {
  const parsed = identity.safeParse(user);
  return (
    parsed.success &&
    !parsed.data.bannedAt &&
    !parsed.data.deletedAt &&
    parsed.data.roles.some((role) =>
      typeof allowed === 'string' ? allowed === role : allowed.includes(role),
    )
  );
}
export const isAdmin = (user: unknown) => hasRole(user, ['admin']);
export const isStaff = (user: unknown) => hasRole(user, ['admin', 'artist', 'moderator']);
export const isEditor = (user: unknown) => hasRole(user, ['admin', 'artist']);

export function isOwner(user: unknown, owner: unknown): boolean {
  const parsed = identity.safeParse(user);
  const ownerId = owner && typeof owner === 'object' ? Reflect.get(owner, 'id') : owner;
  return (
    parsed.success &&
    !parsed.data.bannedAt &&
    !parsed.data.deletedAt &&
    String(parsed.data.id) === String(ownerId)
  );
}

export async function getEntitlementLevel(req: PayloadRequest): Promise<number> {
  if (isStaff(req.user)) return Number.MAX_SAFE_INTEGER;
  if (!hasRole(req.user, roles) || !req.user) return 0;
  const now = new Date().toISOString();
  const result = await req.payload.find({
    collection: 'subscriptions',
    req,
    overrideAccess: true,
    depth: 1,
    limit: 1,
    sort: '-plan.level',
    where: {
      and: [
        { user: { equals: req.user.id } },
        { status: { equals: 'active' } },
        { 'plan.isActive': { equals: true } },
        { currentPeriodStart: { less_than_equal: now } },
        { currentPeriodEnd: { greater_than: now } },
      ],
    },
  });
  const plan: unknown = result.docs[0]?.plan;
  const parsed = z
    .object({ level: z.number().int().nonnegative(), isActive: z.boolean() })
    .safeParse(plan);
  return parsed.success && parsed.data.isActive ? parsed.data.level : 0;
}
export async function hasEntitlement(req: PayloadRequest, minLevel: number): Promise<boolean> {
  return (await getEntitlementLevel(req)) >= minLevel;
}

export const deny: Access = () => false;
export const adminOnly: Access = ({ req }) => isAdmin(req.user);
export const staffOnly: Access = ({ req }) => isStaff(req.user);
export const editorsOnly: Access = ({ req }) => isEditor(req.user);
type Rules = NonNullable<CollectionConfig['access']>;
export const adminAccess: Rules = {
  create: adminOnly,
  read: adminOnly,
  update: adminOnly,
  delete: adminOnly,
};
export const staffAccess: Rules = {
  create: staffOnly,
  read: staffOnly,
  update: staffOnly,
  delete: staffOnly,
};
export const editorAccess: Rules = {
  create: editorsOnly,
  read: editorsOnly,
  update: editorsOnly,
  delete: editorsOnly,
};
export const contentRead: Access = async ({ req }): Promise<boolean | Where> => {
  if (isStaff(req.user)) return true;
  return {
    and: [
      { _status: { equals: 'published' } },
      {
        or: [
          { publishedAt: { less_than_equal: new Date().toISOString() } },
          { publishedAt: { exists: false } },
        ],
      },
      {
        or: [
          { minLevel: { less_than_equal: await getEntitlementLevel(req) } },
          { minLevel: { exists: false } },
        ],
      },
    ],
  };
};
export const contentAccess: Rules = {
  create: editorsOnly,
  read: contentRead,
  update: editorsOnly,
  delete: editorsOnly,
  readVersions: staffOnly,
};
export function ownerAccess(field: string): Rules {
  const read: Access = ({ req }) =>
    isAdmin(req.user) ||
    (hasRole(req.user, roles) && req.user ? { [field]: { equals: req.user.id } } : false);
  return {
    create: ({ req, data }) =>
      req.context?.contentMutation === true && isOwner(req.user, data?.[field]),
    read,
    update: deny,
    delete: ({ req }) => (req.context?.contentMutation === true ? read({ req }) : false),
  };
}
