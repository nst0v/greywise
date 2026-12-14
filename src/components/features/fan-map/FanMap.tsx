'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';

import { BadgeArt } from '@/components/features/badges/BadgeArt';
import { mapHeartBadge } from '@/modules/badges/catalog';

import { takeDraft, type PinDraft } from './api';
import { Atlas } from './Atlas';
import { PinFinish } from './Heart';
import styles from './map.module.css';

import type { Locale } from '@/i18n/config';
import type { View } from '@/modules/fan-map/atlas';
import type { FanMapState } from '@/modules/fan-map/schema';

const PinEditor = lazy(() =>
  import('./PinEditor').then(({ PinEditor }) => ({ default: PinEditor })),
);

export function FanMap({ initial, locale }: { initial: FanMapState | null; locale: Locale }) {
  const t = useTranslations('badges');

  const router = useRouter();
  const client = useQueryClient();
  const rewardId = useId();
  const [updated, setUpdated] = useState<FanMapState>();
  const state = updated ?? initial;
  const [preview, setPreview] = useState<PinDraft & { view?: View }>();
  const locationOnMap = useRef<View | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!initial?.signedIn || new URLSearchParams(location.search).get('pin') !== '1') return;
    const draft = takeDraft(initial.profile?.nickname);
    setPreview({
      pin: draft?.pin ?? initial.own,
      color: draft?.color ?? initial.own?.color ?? 'red',
      description: draft?.description,
      showAuthor: draft?.showAuthor,
    });
    const url = new URL(location.href);
    url.searchParams.delete('pin');
    window.history.replaceState(window.history.state, '', url);
  }, [initial]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  function saved(next: FanMapState) {
    if (next.rewardEarned && !state?.rewardEarned) {
      void client.invalidateQueries({ queryKey: ['badges', 'state'] });
    }
    setUpdated(next);
    setPreview(undefined);
    setNotice(next.own ? t('atlas.done') : t('atlas.deleted'));
    router.refresh();
  }
  const selection = { pin: state?.own ?? null, color: state?.own?.color ?? 'red' } as const;
  const invite = state && !state.own && !state.rewardEarned && !state.rewardUnavailable;
  return (
    <section className={styles.hero} data-fan-map="">
      <PinFinish />
      <Dialog.Root
        open={preview !== undefined}
        onOpenChange={(open) => {
          if (!busy) setPreview(open ? { ...selection, view: locationOnMap.current } : undefined);
        }}
      >
        <header className={styles.header}>
          <h1>{t('hubTitle')}</h1>
        </header>
        {state ? (
          <>
            <div className={styles.action}>
              {invite && (
                <p className={styles.invitation} id={rewardId} data-map-reward="">
                  <BadgeArt code={mapHeartBadge.code} />
                  <span>
                    {t('hubIntro')} <span>{t('hubReward')}</span>
                  </span>
                  <svg
                    aria-hidden
                    viewBox="0 0 64 42"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 32C22 34 31 5 60 15m-10-11 11 11-14 6" />
                  </svg>
                </p>
              )}
              <Dialog.Trigger
                data-pin-edit=""
                aria-describedby={invite ? rewardId : undefined}
                data-has-pin={!!state.own}
                aria-label={state.own ? t('atlas.move') : undefined}
                title={state.own ? t('atlas.move') : undefined}
                className={`pill-button pill-button--ink ${styles.add}`}
              >
                {state.own ? (
                  <Pencil size={19} aria-hidden />
                ) : (
                  <>
                    <Plus size={18} aria-hidden />
                    {t('atlas.add')}
                  </>
                )}
              </Dialog.Trigger>
            </div>
            <Atlas
              locale={locale}
              paused={preview !== undefined}
              key={state.own?.lat + ',' + state.own?.lng}
              state={state}
              pin={state.own}
              onEdit={(view) => setPreview({ ...selection, view })}
              viewRef={locationOnMap}
            />
            <div className={styles.legend} role="status">
              {notice || (!state.pins.length && t('atlas.empty'))}
            </div>
            <Dialog.Portal>
              <Dialog.Overlay className={styles.overlay} />
              <Dialog.Content
                className={styles.dialog}
                onOpenAutoFocus={(e) => {
                  e.preventDefault();
                  title.current?.focus();
                }}
              >
                <div className={styles.top}>
                  <Dialog.Title ref={title} tabIndex={-1}>
                    {state.own ? t('atlas.mine') : t('atlas.add')}
                  </Dialog.Title>
                  <Dialog.Close aria-label={t('atlas.close')} disabled={busy}>
                    <X size={20} aria-hidden />
                  </Dialog.Close>
                </div>
                <Suspense
                  fallback={
                    <Dialog.Description className={styles.loading}>
                      {t('atlas.loading')}
                    </Dialog.Description>
                  }
                >
                  <PinEditor
                    state={state}
                    locale={locale}
                    initial={preview ?? selection}
                    initialView={preview?.view}
                    setBusy={setBusy}
                    onSave={saved}
                  />
                </Suspense>
              </Dialog.Content>
            </Dialog.Portal>
          </>
        ) : (
          <div className={styles.loading} role="alert">
            {t('atlas.unavailable')}
            <button
              type="button"
              className="pill-button pill-button--outline"
              onClick={() => router.refresh()}
            >
              {t('atlas.retry')}
            </button>
          </div>
        )}
      </Dialog.Root>
    </section>
  );
}
