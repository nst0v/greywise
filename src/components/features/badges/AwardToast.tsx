import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { CelebrationToast } from '@/components/ui/celebration-toast';

import { badgeRequest } from './api';
import { BadgeArt } from './BadgeArt';

import type { Locale } from '@/i18n/config';
import type { BadgeView } from '@/modules/badges/types';

export function AwardToast({
  badge,
  awardId,
  pinned,
  locale,
  paused,
  onDismiss,
}: {
  badge: BadgeView;
  awardId: number;
  pinned: number[];
  locale: Locale;
  paused: boolean;
  onDismiss: (awardId: number) => void;
}) {
  const t = useTranslations('badges');
  const pathname = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const dismiss = useCallback(() => onDismiss(awardId), [awardId, onDismiss]);
  const pins = useMutation({
    mutationFn: () =>
      badgeRequest('pins', {
        ids: [...pinned.filter((id) => id !== awardId).slice(0, 2), awardId],
      }),
    onSuccess: async () => {
      if (pathname === `/${locale}/fans/badges` || pathname === `/${locale}/fans`) router.refresh();
      await client.invalidateQueries({ queryKey: ['badges'] });
      onDismiss(awardId);
    },
  });
  return (
    <CelebrationToast
      data-testid="badge-unlock"
      art={<BadgeArt code={badge.code} />}
      caption={t('unlocked')}
      title={badge.title || t('unnamed')}
      closeLabel={t('close')}
      paused={paused}
      keepOpen={pins.isPending || pins.isError}
      duration={8000}
      onDismiss={dismiss}
    >
      <button type="button" onClick={() => pins.mutate()} disabled={pins.isPending}>
        {t('showOnProfile')} <ArrowUpRight size={16} aria-hidden />
      </button>
      {pins.isError && <p role="alert">{t('error')}</p>}
    </CelebrationToast>
  );
}
