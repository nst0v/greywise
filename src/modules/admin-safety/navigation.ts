import { isAdmin, isEditor, isStaff } from '@/access';

const moderationCollections = new Set([
  'users',
  'media',
  'privateMedia',
  'forumCategories',
  'threads',
  'posts_forum',
  'postRevisions',
  'fanUploads',
  'fanQuestions',
  'chatMessages',
  'reports',
  'moderationActions',
  'moderationTemplates',
  'privateDataViews',
  'appeals',
  'wordFilters',
  'copyrightNotices',
  'contests',
  'contestVotes',
]);
const adminCollections = new Set(['authAuditLogs', 'webhookEvents', 'socialAccounts']);
export function canSeeAdminCollection(user: unknown, slug: string) {
  if (isAdmin(user)) return true;
  if (adminCollections.has(slug)) return false;
  if (isEditor(user)) return true;
  return isStaff(user) && moderationCollections.has(slug);
}
export function needsSecondFactor(user: unknown) {
  return isEditor(user);
}
