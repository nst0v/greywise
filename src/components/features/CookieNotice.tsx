'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Link } from '@/i18n/navigation';

export function CookieNotice() {
  const t = useTranslations('cookies');
  const [dismissed, setDismissed] = useState(false);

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
    <div className="cookie-notice" hidden={dismissed}>
      <p>{t('description')}</p>
      <Link href="/privacy">{t('details')}</Link>
      <button className="text-button" onClick={dismiss} type="button">
        {t('dismiss')}
      </button>
    </div>
  );
}
