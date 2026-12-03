'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { PillButton } from '@/components/ui/primitives';

export function RefreshStatus() {
  const router = useRouter();
  const t = useTranslations('payments');
  const [pending, startTransition] = useTransition();
  return (
    <PillButton
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? t('loading') : t('checkStatus')}
    </PillButton>
  );
}
