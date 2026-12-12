import { blockedAuthorConstraints } from '@/modules/account/safety-policy';

import type { PayloadRequest, Where } from 'payload';

// Apply the same restrictions in the public feed, its preview and quoted replies,
// even when a moderator has broader access in the review queue.
export function chatVisibility(req: PayloadRequest, includeOwnPending = true): Where {
  return {
    and: [
      ...blockedAuthorConstraints(req),
      { deletedAt: { exists: false } },
      { 'author.bannedAt': { exists: false } },
      { 'author.deletedAt': { exists: false } },
      { 'author.anonymizedAt': { exists: false } },
      {
        or: [
          { status: { equals: 'visible' } },
          ...(includeOwnPending && req.user
            ? [{ and: [{ author: { equals: req.user.id } }, { status: { equals: 'pending' } }] }]
            : []),
        ],
      },
    ],
  };
}
