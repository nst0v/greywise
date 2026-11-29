'use client';

import { useTranslations } from 'next-intl';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('error');

  return (
    <main className="fallback-shell" id="main-content">
      <h1>{t('title')}</h1>
      <p>{t('description')}</p>
      <button className="button" onClick={reset} type="button">
        {t('retry')}
      </button>
      {error.digest ? (
        <p className="error-reference">{t('reference', { reference: error.digest })}</p>
      ) : null}
    </main>
  );
}
