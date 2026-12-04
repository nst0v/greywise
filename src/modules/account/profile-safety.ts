import 'server-only';

import { detectTextSignals } from '@/modules/moderation/text';
import { getModerationTrust } from '@/modules/moderation/trust';

import type { User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export async function unsafeProfileText(
  payload: Payload,
  req: PayloadRequest,
  data: { bio?: string | null; nickname?: string },
  original?: User,
) {
  const bio = data.bio !== original?.bio ? data.bio : undefined;
  const nickname = data.nickname !== original?.nickname ? data.nickname : undefined;
  if (!bio && !nickname) return false;
  const filters = [];
  for (let page = 1; ; page++) {
    const result = await payload.find({
      collection: 'wordFilters',
      req,
      overrideAccess: true,
      depth: 0,
      page,
      limit: 100,
    });
    filters.push(...result.docs);
    if (!result.hasNextPage) break;
  }
  if (nickname && detectTextSignals(nickname, filters, true).length) return true;
  if (!bio) return false;
  const linksAllowed =
    original && Number.isSafeInteger(original.id) && original.id > 0
      ? (await getModerationTrust(payload, req, original)).linksAllowed
      : false;
  return detectTextSignals(bio, filters, linksAllowed).length > 0;
}
