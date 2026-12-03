import { hasRole, isAdmin, isStaff } from '@/access';

import type { Access } from 'payload';

export const staffRoles = ['admin', 'artist', 'moderator'] as const;

export function hasStaffRole(user: unknown): boolean {
  return isStaff(user);
}

export function hasAdminRole(user: unknown): boolean {
  return isAdmin(user);
}

export const staffOnly: Access = ({ req }) => hasStaffRole(req.user);
export const adminsOnly: Access = ({ req }) => hasAdminRole(req.user);
export const adminOrSelf: Access = ({ req }) => {
  if (hasAdminRole(req.user)) return true;
  if (!hasRole(req.user, ['fan', 'vip', ...staffRoles]) || !req.user) return false;
  return { id: { equals: req.user.id } };
};
