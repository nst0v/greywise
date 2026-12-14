import { queryOptions } from '@tanstack/react-query';

import { badgeRequest, readBadgeState } from './api';

import type { Locale } from '@/i18n/config';

// Share the catalog with the account. Reading a cached page must never trigger a toast.
export function badgeStateQuery(userId: number, locale: Locale, pathname: string) {
  return queryOptions({
    queryKey: ['badges', 'state', userId, locale, pathname],
    queryFn: async () => {
      const data = await readBadgeState(locale);
      await badgeRequest('visit', {}).catch(() => undefined);
      return data;
    },
    retry: false,
    staleTime: 30000,
  });
}
