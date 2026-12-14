'use client';

import { MapPin, Pin as PinIcon, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { takeDraft, type PinDraft } from './api';
import { Atlas } from './Atlas';
import styles from './map.module.css';

import type { Locale } from '@/i18n/config';
import type { FanMapState } from '@/modules/fan-map/schema';

const PinEditor = lazy(() =>
  import('./PinEditor').then(({ PinEditor }) => ({ default: PinEditor })),
);

export function FanMap({ initial, locale }: { initial: FanMapState | null; locale: Locale }) {
  const t = useTranslations('badges');

  const router = useRouter();
  const [updated, setUpdated] = useState<FanMapState>();
  const state = updated ?? initial;
  const [preview, setPreview] = useState<PinDraft>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!initial?.signedIn || new URLSearchParams(location.search).get('pin') !== '1') return;
    const draft = takeDraft();
    setPreview({
      pin: draft?.pin ?? initial.own,
      color: draft?.color ?? initial.own?.color ?? 'red',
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
    setUpdated(next);
    setPreview(undefined);
    setNotice(next.own ? t('atlas.done') : t('atlas.deleted'));
    router.refresh();
  }
  const selection = { pin: state?.own ?? null, color: state?.own?.color ?? 'red' } as const;
  const count = state?.pins.reduce((sum, pin) => sum + pin.count, 0) ?? 0;
  return (
    <section className={styles.hero} data-fan-map="">
      <Dialog.Root
        open={preview !== undefined}
        onOpenChange={(open) => {
          if (!busy) setPreview(open ? selection : undefined);
        }}
      >
        <header className={styles.header}>
          <h1>{t('hubTitle')}</h1>
          <p>
            {t('hubIntro')}
            <svg
              aria-hidden
              viewBox="0 0 75 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 9C33 0 53 5 66 34m-13-6 14 7 3-14" />
            </svg>
          </p>
        </header>
        {state ? (
          <>
            <Atlas
              locale={locale}
              paused={preview !== undefined}
              key={state.own?.lat + ',' + state.own?.lng}
              state={state}
              pin={state.own}
              choose={(pin) => setPreview({ ...selection, pin })}
            />
            <div className={styles.legend}>
              <span>
                <MapPin size={15} aria-hidden />
                {t('atlas.count', { count })}
              </span>
              <span role="status">
                {state.own && (
                  <i
                    aria-hidden
                    style={{ backgroundColor: `var(--color-pin-${state.own.color})` }}
                  />
                )}
                {notice || (state.own ? t('atlas.mine') : '')}
              </span>
            </div>
            <Dialog.Trigger
              data-pin-edit=""
              className={`pill-button pill-button--ink ${styles.add}`}
            >
              <PinIcon size={18} aria-hidden />
              {state.own ? t('atlas.move') : t('atlas.add')}
            </Dialog.Trigger>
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
                    {t('atlas.title')}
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
