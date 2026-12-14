'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { badgeRequest, readBadgeState } from './api';
import { BadgeArt } from './BadgeArt';
import styles from './badges.module.css';

import type { Locale } from '@/i18n/config';
import type { BadgeView } from '@/modules/badges/types';

const displayed = new Set<number>();
export function BadgeRuntime({ locale }: { locale: Locale }) {
  const t = useTranslations('badges');
  const pathname = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const [unlocked, setUnlocked] = useState<BadgeView | null>(null);
  const state = useQuery({
    queryKey: ['badges', 'state', locale, pathname],
    queryFn: async () => {
      const data = await readBadgeState(locale);
      await badgeRequest('visit', {}).catch(() => undefined);
      const badge = data.pendingUnlocks.find(
        (candidate) => candidate.awardId !== null && !displayed.has(candidate.awardId),
      );
      if (badge?.awardId !== null && badge?.awardId !== undefined) {
        const claim = await badgeRequest<{ claimed: boolean }>('ack', { awardId: badge.awardId });
        displayed.add(badge.awardId);
        if (claim.claimed) return { ...data, justUnlocked: badge };
      }
      return { ...data, justUnlocked: null };
    },
    retry: false,
    staleTime: 30000,
    refetchInterval: (query) => (query.state.error ? false : 20000),
  });
  useEffect(() => {
    if (state.data?.justUnlocked) setUnlocked(state.data.justUnlocked);
  }, [state.data]);
  const pins = useMutation({
    mutationFn: async () => {
      if (unlocked?.awardId === null || unlocked?.awardId === undefined) return;
      const ids = [
        ...(state.data?.pinned ?? []).filter((id) => id !== unlocked.awardId).slice(0, 2),
        unlocked.awardId,
      ];
      await badgeRequest('pins', { ids });
    },
    onSuccess: async () => {
      setUnlocked(null);
      if (pathname === `/${locale}/fans/badges` || pathname === `/${locale}/fans`) router.refresh();
      await client.invalidateQueries({ queryKey: ['badges'] });
    },
  });
  if (!unlocked) return null;
  return (
    <aside className={styles.toast} role="status" aria-live="polite" data-testid="badge-unlock">
      <div className={styles.row}>
        <BadgeArt code={unlocked.code} />
        <div>
          <p>{t('unlocked')}</p>
          <strong>{unlocked.title}</strong>
        </div>
      </div>
      <div className={styles.row}>
        <button className={styles.button} onClick={() => pins.mutate()} disabled={pins.isPending}>
          {t('showOnProfile')}
        </button>
        <button className={styles.button} onClick={() => setUnlocked(null)}>
          {t('close')}
        </button>
      </div>
      {pins.isError && <p role="alert">{t('error')}</p>}
    </aside>
  );
}
