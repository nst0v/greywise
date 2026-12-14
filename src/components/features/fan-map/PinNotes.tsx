import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, X, ZoomIn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';

import { readNotes } from './api';
import { Heart } from './Heart';
import styles from './notes.module.css';

import type { Pin } from '@/modules/fan-map/schema';

export function PinNotes({
  location,
  shared,
  onClose,
  onZoom,
}: {
  location: Pin;
  shared: boolean;
  onClose: () => void;
  onZoom?: () => void;
}) {
  const t = useTranslations('badges.atlas');
  const [page, setPage] = useState(1);
  const opener = useRef<HTMLElement | null>(null);
  const notes = useQuery({
    queryKey: ['fan-map-notes', location.lat, location.lng, page],
    queryFn: ({ signal }) => readNotes(location, page, signal),
    gcTime: 0,
    retry: false,
  });
  return (
    <Dialog.Root
      defaultOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.sheet}
          aria-describedby={undefined}
          data-pin-notes=""
          onOpenAutoFocus={() => {
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus({ preventScroll: true });
          }}
        >
          <header>
            <Dialog.Title>{shared ? t('notesTitle') : t('singleTitle')}</Dialog.Title>
            <Dialog.Close aria-label={t('close')}>
              <X size={20} aria-hidden />
            </Dialog.Close>
          </header>
          <div className={styles.entries} aria-live="polite">
            {notes.isPending ? (
              <p role="status">{t('notesLoading')}</p>
            ) : notes.isError ? (
              <>
                <p role="alert">{t('notesUnavailable')}</p>
                <button type="button" onClick={() => void notes.refetch()}>
                  {t('retry')}
                </button>
              </>
            ) : notes.data.items.length === 0 ? (
              <p>{t('notesEmpty')}</p>
            ) : (
              notes.data.items.map((entry, index) => (
                <article key={index}>
                  <Heart color={entry.color} />
                  <div>
                    <bdi>{entry.nickname || t('anonymous')}</bdi>
                    {entry.description && <p dir="auto">{entry.description}</p>}
                  </div>
                </article>
              ))
            )}
          </div>
          {(page > 1 || notes.data?.hasMore) && (
            <div className={styles.pages}>
              <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
                <ArrowLeft aria-hidden size={16} /> {t('previous')}
              </button>
              <button
                type="button"
                disabled={!notes.data?.hasMore}
                onClick={() => setPage(page + 1)}
              >
                {t('next')} <ArrowRight aria-hidden size={16} />
              </button>
            </div>
          )}
          {onZoom && (
            <button
              type="button"
              className="pill-button pill-button--outline"
              onClick={() => {
                opener.current = null;
                onClose();
                onZoom();
              }}
            >
              <ZoomIn size={17} aria-hidden /> {t('closer')}
            </button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
