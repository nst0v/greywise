import type { Locale } from '@/i18n/config';
import type { BadgeState } from '@/modules/badges/types';

export async function badgeRequest<T>(action: string, input?: unknown): Promise<T> {
  const response = await fetch(
    `/api/badges/${action}`,
    input === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        },
  );
  if (!response.ok) throw new Error(String(response.status));
  const result: unknown = await response.json();
  if (result && typeof result === 'object' && Reflect.get(result, 'ok') === false)
    throw new Error('rejected');
  return result as T;
}
export const readBadgeState = (locale: Locale) =>
  badgeRequest<BadgeState>(`state?locale=${locale}`);
