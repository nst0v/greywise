import 'server-only';

import { createLocalReq } from 'payload';

import { getEntitlementLevel, hasRole } from '@/access';
import { getPayloadClient } from '@/lib/payload';

import { AuthError } from './errors';

import type { Role } from '@/modules/schema/constants';

export { AuthError } from './errors';

export function authorizeRole(user: unknown, roles: readonly Role[]) {
  if (!hasRole(user, roles)) throw new AuthError('forbidden', 403);
}

export async function requireUser(headers: Headers) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  if (!user || user.bannedAt || user.deletedAt || user.anonymizedAt)
    throw new AuthError('credentials', 401);
  const req = await createLocalReq({ user, req: { headers } }, payload);
  return { payload, user, req };
}

export async function requireRole(headers: Headers, roles: readonly Role[]) {
  const context = await requireUser(headers);
  authorizeRole(context.user, roles);
  return context;
}

export async function requireEntitlement(headers: Headers, minimum: number) {
  const context = await requireUser(headers);
  if (
    !Number.isSafeInteger(minimum) ||
    minimum < 1 ||
    (await getEntitlementLevel(context.req)) < minimum
  )
    throw new AuthError('forbidden', 403);
  return context;
}
