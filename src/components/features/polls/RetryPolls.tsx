'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { PillButton } from '@/components/ui/primitives';

export function RetryPolls() {
  const t = useTranslations('polls');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div>
      <p role="alert">{t('error')}</p>
      <PillButton
        variant="outline"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? t('load') : t('retry')}
      </PillButton>
    </div>
  );
}
