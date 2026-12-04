import { isAdmin, isStaff } from '@/access';
import { AuthError } from '@/modules/auth/errors';

import type { SafetyAction } from './schemas';
import type { User } from '@/payload-types';

export const reportPriority = (reason: string) => (['hate', 'harassment'].includes(reason) ? 1 : 2);
export const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id;
export function assertModerator(
  actor: User,
  target?: Pick<User, 'id' | 'roles' | 'bannedAt' | 'deletedAt'>,
) {
  if (!isStaff(actor) || target?.id === actor.id || (target && isStaff(target) && !isAdmin(actor)))
    throw new AuthError('forbidden', 403);
}
export function assertAppealReviewer(originalModerator: number, reviewer: User) {
  if (!isStaff(reviewer) || originalModerator === reviewer.id)
    throw new AuthError('forbidden', 403);
}
export function actionRecord(
  action: SafetyAction,
):
  | 'approve'
  | 'hide'
  | 'delete'
  | 'warn'
  | 'mute'
  | 'ban'
  | 'shadowBan'
  | 'revokeTrust'
  | 'restore' {
  return action === 'mute24h' || action === 'mute7d'
    ? 'mute'
    : action === 'dismiss'
      ? 'restore'
      : action;
}
