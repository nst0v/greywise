'use client';

import { useTranslations } from 'next-intl';

import { PillButton } from '@/components/ui/primitives';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations('error');
  return (
    <main className="section-shell" id="main-content">
      <h1 className="brand-title">{t('title')}</h1>
      <p role="alert">{t('description')}</p>
      <PillButton onClick={reset}>{t('retry')}</PillButton>
    </main>
  );
}
