import 'server-only';

import { isStaff } from '@/access';
import { portal } from '@/config/portal';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export async function getModerationTrust(
  payload: Payload,
  req: PayloadRequest,
  author: Pick<User, 'id' | 'roles' | 'createdAt' | 'shadowBannedAt' | 'bannedAt'> & {
    trustRevokedAt?: string | null;
  },
  now = Date.now(),
) {
  if (isStaff(author)) return { trusted: true, approvedPosts: 3, linksAllowed: true };
  let approvedPosts = 0;
  for (const collection of [
    'threads',
    'posts_forum',
    'fanUploads',
    'chatMessages',
    'fanQuestions',
  ] as const) {
    const count = await payload.count({
      collection,
      req,
      overrideAccess: true,
      where: {
        author: { equals: author.id },
        status: { equals: collection === 'fanUploads' ? 'approved' : 'visible' },
        deletedAt: { exists: false },
        ...(collection === 'fanUploads' ? {} : { moderationApprovedAt: { exists: true } }),
      },
    });
    approvedPosts += count.totalDocs;
  }
  const trusted =
    approvedPosts >= portal.moderation.trustedApprovals &&
    !author.trustRevokedAt &&
    !author.shadowBannedAt &&
    !author.bannedAt;
  return {
    trusted,
    approvedPosts,
    linksAllowed:
      trusted &&
      now - Date.parse(author.createdAt) >= portal.moderation.linkMinimumAgeDays * 86400000,
  };
}
