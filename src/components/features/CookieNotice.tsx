'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { routePath } from '@/config/routes';
import { Link } from '@/i18n/navigation';

export function CookieNotice() {
  const locale = useLocale();
  const t = useTranslations('cookies');
  const [dismissed, setDismissed] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem('greywiese:cookie-notice') === 'dismissed');
    } catch {
      setDismissed(false);
    }
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem('greywiese:cookie-notice', 'dismissed');
    } catch {
      // The notice can still be dismissed for this page view.
    }
  }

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
        <p>{t('requiredOnly')}</p>
        <Link href={routePath('cookies', locale)}>{t('policy')}</Link>
        <button className="text-button" onClick={() => settings.current?.close()} type="button">
          {t('close')}
        </button>
      </dialog>
      <div className="cookie-notice" hidden={dismissed}>
        <p>{t('description')}</p>
        <Link href={routePath('privacy', locale)}>{t('details')}</Link>
        <button className="text-button" onClick={dismiss} type="button">
          {t('dismiss')}
        </button>
      </div>
    </>
  );
}
