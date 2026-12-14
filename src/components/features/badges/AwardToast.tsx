import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { badgeRequest } from './api';
import styles from './award-toast.module.css';
import { BadgeArt } from './BadgeArt';

import type { Locale } from '@/i18n/config';
import type { BadgeView } from '@/modules/badges/types';
import type { CSSProperties, KeyboardEvent } from 'react';

// Stable trajectories keep an in-flight burst unchanged through renders.
const ribbons = Array.from(
  { length: 36 },
  (_, i) =>
    ({
      '--x': (((i * 13) % 37) - 18) * 0.96 + 'rem',
      '--peak': -(5 + ((i * 17) % 29) / 3) + 'rem',
      '--turn': (i % 2 ? -1 : 1) * (240 + (i % 7) * 56) + 'deg',
      '--delay': 60 + ((i * 47) % 210) + 'ms',
      '--flight': 1120 + ((i * 79) % 360) + 'ms',
    }) as CSSProperties,
);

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
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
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
  useEffect(() => {
    if (paused || hover || focus || pins.isPending || pins.isError) return;
    const timer = window.setTimeout(() => onDismiss(awardId), 8000);
    return () => window.clearTimeout(timer);
  }, [awardId, focus, hover, onDismiss, paused, pins.isPending, pins.isError]);

  function closeOnEscape(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') onDismiss(awardId);
  }
  return (
    <aside
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="badge-unlock"
      className={styles.toast}
      data-paused={paused}
      onPointerEnter={(event) => setHover(event.pointerType === 'mouse')}
      onPointerLeave={() => setHover(false)}
      onFocusCapture={() => setFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      }}
    >
      <div aria-hidden className={styles.confetti} data-confetti="">
        {ribbons.map((style, index) => (
          <i key={index} style={style} />
        ))}
      </div>
      <BadgeArt code={badge.code} />
      <div className={styles.content}>
        <p>{t('unlocked')}</p>
        <strong>{badge.title || t('unnamed')}</strong>
        <button
          type="button"
          onClick={() => pins.mutate()}
          onKeyDown={closeOnEscape}
          disabled={pins.isPending}
        >
          {t('showOnProfile')} <ArrowUpRight size={16} aria-hidden />
        </button>
        {pins.isError && <p role="alert">{t('error')}</p>}
      </div>
      <button
        type="button"
        className={styles.close}
        onKeyDown={closeOnEscape}
        aria-label={t('close')}
        onClick={() => onDismiss(awardId)}
      >
        <X aria-hidden size={19} />
      </button>
    </aside>
  );
}
