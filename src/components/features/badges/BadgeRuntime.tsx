'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { badgeRequest } from './api';
import { AwardToast } from './AwardToast';
import { badgeStateQuery } from './state-query';

import type { Locale } from '@/i18n/config';
import type { BadgeView } from '@/modules/badges/types';

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-scroll-locked'] });
  return () => {
    document.removeEventListener('visibilitychange', onChange);
    observer.disconnect();
  };
}

function canCelebrate() {
  return !document.hidden && !document.body.hasAttribute('data-scroll-locked');
}

export function BadgeRuntime({ locale, userId }: { locale: Locale; userId: number }) {
  const pathname = usePathname();
  const ready = useSyncExternalStore(subscribe, canCelebrate, () => false);
  const [unlocked, setUnlocked] = useState<BadgeView | null>(null);
  const dismiss = useCallback((awardId: number) => {
    setUnlocked((current) => (current?.awardId === awardId ? null : current));
  }, []);
  const [handled, setHandled] = useState<ReadonlySet<number>>(() => new Set());
  const attempted = useRef<number | undefined>(undefined);
  const state = useQuery({
    ...badgeStateQuery(userId, locale, pathname),
    refetchInterval: 20000,
    refetchOnWindowFocus: 'always',
  });
  const { mutate: claim, isPending } = useMutation({
    mutationFn: ({ awardId }: { awardId: number; badge: BadgeView }) =>
      badgeRequest<{ claimed: boolean }>('ack', { awardId }),
    onSuccess: ({ claimed }, { badge, awardId }) => {
      setHandled((previous) => new Set(previous).add(awardId));
      attempted.current = undefined;
      if (claimed) setUnlocked(badge);
    },
  });
  const pending = state.data?.pendingUnlocks;
  useEffect(() => {
    // Claim only the next visible award. A failed claim can retry after the next fresh read.
    if (!ready || unlocked || isPending || attempted.current === state.dataUpdatedAt) return;
    const badge = pending?.find((item) => item.awardId !== null && !handled.has(item.awardId));
    if (badge?.awardId === null || badge?.awardId === undefined) return;
    attempted.current = state.dataUpdatedAt;
    claim({ awardId: badge.awardId, badge });
  }, [claim, handled, isPending, pending, ready, state.dataUpdatedAt, unlocked]);

  if (!unlocked || unlocked.awardId === null) return null;
  return (
    <AwardToast
      key={unlocked.awardId}
      badge={unlocked}
      awardId={unlocked.awardId}
      pinned={state.data?.pinned ?? []}
      locale={locale}
      paused={!ready}
      onDismiss={dismiss}
    />
  );
}
