import * as z from 'zod/mini';

import { portal } from '@/config/portal';

export const consentStorageKey = 'greywiese:analytics-consent';
const cookieConsent = z.object({
  version: z.literal(portal.legal.cookieConsentVersion),
  analytics: z.boolean(),
  savedAt: z.int().check(z.nonnegative()),
});
export function readAnalyticsConsent(value: string | null, now = Date.now()) {
  if (!value) return null;
  try {
    const parsed = cookieConsent.safeParse(JSON.parse(value) as unknown);
    if (
      !parsed.success ||
      parsed.data.savedAt > now ||
      now - parsed.data.savedAt >= portal.legal.cookieConsentDays * 86_400_000
    )
      return null;
    return parsed.data;
  } catch {
    return null;
  }
}
export function analyticsAllowed(
  value: string | null,
  now = Date.now(),
  enabled: boolean = portal.legal.analyticsEnabled,
) {
  return enabled && readAnalyticsConsent(value, now)?.analytics === true;
}
export function analyticsConsentValue(analytics: boolean, now = Date.now()) {
  return JSON.stringify({ version: portal.legal.cookieConsentVersion, analytics, savedAt: now });
}
