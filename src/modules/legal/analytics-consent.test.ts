import { describe, expect, it } from 'vitest';

import { portal } from '@/config/portal';

import { analyticsAllowed, analyticsConsentValue, readAnalyticsConsent } from './analytics-consent';

describe('optional analytics consent', () => {
  const now = 1_800_000_000_000;
  it('keeps analytics off until explicitly enabled and accepted', () => {
    expect(analyticsAllowed(null, now, true)).toBe(false);
    expect(analyticsAllowed(analyticsConsentValue(false, now), now, true)).toBe(false);
    expect(analyticsAllowed(analyticsConsentValue(true, now), now, true)).toBe(true);
    expect(analyticsAllowed(analyticsConsentValue(true, now), now)).toBe(true);
    expect(analyticsAllowed(analyticsConsentValue(true, now), now, false)).toBe(false);
  });
  it('fails closed on malformed, old, expired or future consent', () => {
    for (const value of [
      'dismissed',
      '{',
      '{}',
      JSON.stringify({ version: 'old', analytics: true, savedAt: now }),
      analyticsConsentValue(true, now + 1),
      analyticsConsentValue(true, now - portal.legal.cookieConsentDays * 86_400_000),
    ]) {
      expect(readAnalyticsConsent(value, now)).toBeNull();
    }
  });
});
