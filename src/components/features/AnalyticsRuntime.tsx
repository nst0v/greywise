'use client';

import { useMutation } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { portal } from '@/config/portal';
import { analyticsConsentCookie, analyticsPath, referrerHost } from '@/modules/analytics/browser';
import {
  analyticsAllowed,
  consentStorageKey,
  readAnalyticsConsent,
} from '@/modules/legal/analytics-consent';

import type { Locale } from '@/i18n/config';

function currentConsent() {
  try {
    return localStorage.getItem(consentStorageKey);
  } catch {
    return null;
  }
}
export function syncAnalyticsConsentCookie(value: string) {
  const consent = readAnalyticsConsent(value);
  document.cookie = `${analyticsConsentCookie}=${encodeURIComponent(consent ? value : '')}; Path=/; Max-Age=${consent ? Math.max(0, Math.floor((consent.savedAt + portal.legal.cookieConsentDays * 86400000 - Date.now()) / 1000)) : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}

export function AnalyticsRuntime({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const { mutate } = useMutation({
    scope: { id: 'analytics-transport' },
    mutationFn: async (accepted: boolean) => {
      if (!accepted) {
        await fetch('/api/analytics/visit', {
          method: 'DELETE',
          credentials: 'same-origin',
          keepalive: true,
        });
        return;
      }
      const search = new URLSearchParams(location.search);
      const sourceHost = referrerHost(document.referrer);
      await fetch('/api/analytics/visit', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          path: analyticsPath(pathname),
          locale,
          referrer: sourceHost ? `https://${sourceHost}` : '',
          utmSource: search.get('utm_source') ?? '',
          utmMedium: search.get('utm_medium') ?? '',
          utmCampaign: search.get('utm_campaign') ?? '',
        }),
      });
    },
    retry: false,
  });
  useEffect(() => {
    const consent = currentConsent();
    syncAnalyticsConsentCookie(consent ?? '');
    if (analyticsAllowed(consent)) mutate(true);
    const changed = () => mutate(analyticsAllowed(currentConsent()));
    window.addEventListener('greywiese:consent-change', changed);
    return () => window.removeEventListener('greywiese:consent-change', changed);
  }, [pathname, locale, mutate]);
  return null;
}
