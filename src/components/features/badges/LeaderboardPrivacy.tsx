'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { badgeRequest } from './api';

export function LeaderboardPrivacy({ optOut }: { optOut: boolean }) {
  const t = useTranslations('badges');
  const router = useRouter();
  const privacy = useMutation({
    mutationFn: (next: boolean) => badgeRequest('privacy', { optOut: next }),
    onSuccess: () => router.refresh(),
  });
  return (
    <div>
      <label>
        <input
          type="checkbox"
          checked={privacy.isSuccess ? Boolean(privacy.variables) : optOut}
          disabled={privacy.isPending}
          onChange={(event) => privacy.mutate(event.target.checked)}
        />{' '}
        {t('privacy')}
      </label>
      {privacy.isError && <p role="alert">{t('error')}</p>}
    </div>
  );
}
