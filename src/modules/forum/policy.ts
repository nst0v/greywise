import { hasRole, isAdmin, isOwner } from '@/access';

export const forumEditWindowMs = 15 * 60_000;
type ForumIdentity = {
  id: number;
  roles: string[];
  bannedAt?: string | null;
  deletedAt?: string | null;
  anonymizedAt?: string | null;
  mutedUntil?: string | null;
};
type OwnedPost = { author: unknown; createdAt: string; deletedAt?: string | null };

export function canWriteForum(user: ForumIdentity | null | undefined, now = Date.now()): boolean {
  return Boolean(
    user &&
    hasRole(user, ['fan', 'vip', 'moderator', 'artist', 'admin']) &&
    !user.anonymizedAt &&
    (!user.mutedUntil || Date.parse(user.mutedUntil) <= now),
  );
}
export function canReadForumCategory(
  category: { isVipOnly?: boolean | null; isAdult?: boolean | null; minLevel?: number | null },
  viewer: { level: number; adult: boolean; staff?: boolean },
): boolean {
  return Boolean(
    viewer.staff ||
    ((!category.isVipOnly || viewer.level >= 1) &&
      (!category.isAdult || viewer.adult) &&
      viewer.level >= (category.minLevel ?? 0)),
  );
}
export function canEditForumPost(
  user: ForumIdentity | null | undefined,
  post: OwnedPost,
  now = Date.now(),
): boolean {
  const age = now - Date.parse(post.createdAt);
  return Boolean(
    canWriteForum(user, now) &&
    !post.deletedAt &&
    (isAdmin(user) || (isOwner(user, post.author) && age >= 0 && age <= forumEditWindowMs)),
  );
}
export function canDeleteForumPost(user: ForumIdentity | null | undefined, post: OwnedPost) {
  return Boolean(
    user &&
    hasRole(user, ['fan', 'vip', 'moderator', 'artist', 'admin']) &&
    (isOwner(user, post.author) || hasRole(user, ['moderator', 'admin'])),
  );
}
export const canPostOfficially = (user: unknown) => hasRole(user, ['artist', 'admin']);
export const canModerateForum = (user: unknown) => hasRole(user, ['moderator', 'admin']);
export const canPinForum = (user: unknown) => hasRole(user, ['moderator', 'artist', 'admin']);

export function forumPostingLimits(createdAt: string, now = Date.now()) {
  const age = now - Date.parse(createdAt);
  return age >= 86_400_000 ? { minute: 5, hour: 30 } : { minute: 2, hour: 10 };
}
