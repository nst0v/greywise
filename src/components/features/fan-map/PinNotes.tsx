import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, MapPin, X, ZoomIn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';

import { encodeCells, pinCellLimit } from '@/modules/fan-map/schema';

import { readNotes } from './api';
import { Heart } from './Heart';
import styles from './notes.module.css';

import type { Locale } from '@/i18n/config';
import type { Group } from '@/modules/fan-map/atlas';
import type { Pin } from '@/modules/fan-map/schema';

export function PinNotes({
  group,
  locale,
  onClose,
  onLocate,
  onZoom,
}: {
  group: Group | 'all';
  locale: Locale;
  onClose: () => void;
  onLocate: (pin: Pin) => void;
  onZoom?: () => void;
}) {
  const t = useTranslations('badges.atlas');
  const [pages, setPages] = useState([{ start: 0, page: 1 }]);
  const { start, page } = pages.at(-1) ?? { start: 0, page: 1 };
  const cells =
    group === 'all' ? 'all' : encodeCells(group.cells.slice(start, start + pinCellLimit));
  const extra = group !== 'all' && group.cells.length > start + pinCellLimit;
  const opener = useRef<HTMLElement | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const notes = useQuery({
    queryKey: ['fan-map-notes', cells, page, locale],
    queryFn: ({ signal }) => readNotes(cells, page, locale, signal),
    gcTime: 0,
    retry: false,
  });
  const title =
    group === 'all'
      ? t('everyone')
      : group.count === 1
        ? t('singleTitle')
        : t('count', { count: group.count });
  const more = notes.data && (notes.data.hasMore || extra);
  function turnPage(next: boolean) {
    list.current?.scrollTo(0, 0);
    const following = notes.data?.hasMore
      ? { start, page: page + 1 }
      : { start: start + pinCellLimit, page: 1 };
    setPages(next ? [...pages, following] : pages.slice(0, -1));
  }
  function locate(action: () => void) {
    opener.current = null;
    onClose();
    action();
  }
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
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label={t('close')}>
              <X size={20} aria-hidden />
            </Dialog.Close>
          </header>
          <div ref={list} className={styles.entries} aria-live="polite">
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
                    {entry.city && <small>{entry.city}</small>}
                    {entry.description && <p dir="auto">{entry.description}</p>}
                  </div>
                  {(group === 'all' || group.cells.length > 1) && (
                    <button
                      type="button"
                      className={styles.locate}
                      title={t('locate')}
                      aria-label={t('showPerson', {
                        name: entry.nickname || entry.city || t('anonymous'),
                      })}
                      onClick={() => locate(() => onLocate(entry))}
                    >
                      <MapPin aria-hidden size={18} />
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
          {(pages.length > 1 || more) && (
            <div className={styles.pages}>
              <button type="button" disabled={pages.length === 1} onClick={() => turnPage(false)}>
                <ArrowLeft aria-hidden size={16} /> {t('previous')}
              </button>
              <button type="button" disabled={!more} onClick={() => turnPage(true)}>
                {t('next')} <ArrowRight aria-hidden size={16} />
              </button>
            </div>
          )}
          {onZoom && (
            <button
              type="button"
              className="pill-button pill-button--outline"
              onClick={() => locate(onZoom)}
            >
              <ZoomIn size={17} aria-hidden /> {t('closer')}
            </button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
