'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { syncAnalyticsConsentCookie } from '@/components/features/AnalyticsRuntime';
import { routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';
import {
  analyticsAllowed,
  analyticsConsentValue,
  consentStorageKey,
  readAnalyticsConsent,
} from '@/modules/legal/analytics-consent';

export function CookieNotice({ privacy, cookies }: { privacy: boolean; cookies: boolean }) {
  const locale = useLocale();
  const t = useTranslations('cookies');
  const [dismissed, setDismissed] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      setDismissed(readAnalyticsConsent(localStorage.getItem(consentStorageKey)) !== null);
    } catch {
      setDismissed(false);
    }
  }, []);

  function choose(analytics: boolean) {
    setDismissed(true);
    const value = analyticsConsentValue(analytics);
    let stored = false;
    try {
      localStorage.setItem(consentStorageKey, value);
      stored = true;
    } catch {
      /* The choice lasts for this page view when browser storage is unavailable. */
    }
    syncAnalyticsConsentCookie(stored ? value : '');
    window.dispatchEvent(
      new CustomEvent('greywiese:consent-change', {
        detail: { analytics: analyticsAllowed(stored ? value : null) },
      }),
    );
    settings.current?.close();
  }
  const choices = (
    <>
      <button className="text-button" onClick={() => choose(false)} type="button">
        {t('requiredOnly')}
      </button>
      <button className="text-button" onClick={() => choose(true)} type="button">
        {t('acceptAnalytics')}
      </button>
    </>
  );

  return (
    <>
      <button
        aria-controls="cookie-settings"
        aria-haspopup="dialog"
        className="text-button"
        onClick={() => settings.current?.showModal()}
        type="button"
      >
        {t('settings')}
      </button>
      <dialog
        aria-label={t('settings')}
        className="cookie-settings"
        id="cookie-settings"
        ref={settings}
      >
        <p>{t('description')}</p>
        <p>{t('optional')}</p>
        {choices}
        {cookies && <Link href={routePath('cookies', locale)}>{t('policy')}</Link>}
        <button className="text-button" onClick={() => settings.current?.close()} type="button">
          {t('close')}
        </button>
      </dialog>
      <div className="cookie-notice" hidden={dismissed}>
        <div>
          <p>{t('description')}</p>
          <p>{t('optional')}</p>
        </div>
        {privacy && <Link href={routePath('privacy', locale)}>{t('details')}</Link>}
        {choices}
      </div>
    </>
  );
}
