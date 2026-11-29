import { z } from 'zod';

import type { Access } from 'payload';

export const staffRoles = ['admin', 'artist', 'moderator'] as const;
const staffIdentity = z.object({
  id: z.union([z.number(), z.string()]),
  roles: z.array(z.enum(staffRoles)),
});

export function hasStaffRole(user: unknown): boolean {
  const parsed = staffIdentity.safeParse(user);
  return parsed.success && parsed.data.roles.length > 0;
}

export function hasAdminRole(user: unknown): boolean {
  const parsed = staffIdentity.safeParse(user);
  return parsed.success && parsed.data.roles.includes('admin');
}

export const staffOnly: Access = ({ req }) => hasStaffRole(req.user);
export const adminsOnly: Access = ({ req }) => hasAdminRole(req.user);
export const adminOrSelf: Access = ({ req }) => {
  if (hasAdminRole(req.user)) return true;
  if (!hasStaffRole(req.user) || !req.user) return false;
  return { id: { equals: req.user.id } };
};
