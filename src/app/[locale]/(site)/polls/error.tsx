'use client';

import { useTranslations } from 'next-intl';

export default function PollError({ reset }: { reset: () => void }) {
  const t = useTranslations('polls');
  return (
    <main id="main-content" className="section-shell">
      <p role="alert">{t('error')}</p>
      <button type="button" className="pill-button pill-button--outline" onClick={reset}>
        {t('retry')}
      </button>
    </main>
  );
}
