import { queryOptions } from '@tanstack/react-query';

import { badgeRequest, readBadgeState } from './api';

import type { Locale } from '@/i18n/config';

const displayed = new Set<number>();

// The account and unlock toast share one request and one acknowledgement.
export function badgeStateQuery(userId: number, locale: Locale, pathname: string) {
  return queryOptions({
    queryKey: ['badges', 'state', userId, locale, pathname],
    queryFn: async () => {
      const data = await readBadgeState(locale);
      await badgeRequest('visit', {}).catch(() => undefined);
      const badge = data.pendingUnlocks.find(
        (candidate) => candidate.awardId !== null && !displayed.has(candidate.awardId),
      );
      if (badge?.awardId !== null && badge?.awardId !== undefined) {
        const claim = await badgeRequest<{ claimed: boolean }>('ack', { awardId: badge.awardId });
        displayed.add(badge.awardId);
        if (claim.claimed) return { ...data, justUnlocked: badge };
      }
      return { ...data, justUnlocked: null };
    },
    retry: false,
    staleTime: 30000,
  });
}
