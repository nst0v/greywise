import type { User } from '@/payload-types';
import type { PayloadRequest, Where } from 'payload';

export const safetyIds = (values: (number | { id: number })[] | null | undefined) =>
  (values ?? []).map((value) => (typeof value === 'number' ? value : value.id));

export function blocksUser(user: Pick<User, 'blockedUsers'>, id: number): boolean {
  return safetyIds(user.blockedUsers).includes(id);
}
export function blockedAuthorConstraints(req: PayloadRequest, prefix = 'author'): Where[] {
  const blocked = safetyIds(req.user?.blockedUsers);
  return blocked.length ? [{ [prefix]: { not_in: blocked } }] : [];
}
