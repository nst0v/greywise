'use client';

import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useRef } from 'react';

import { swipedVideo } from '@/modules/fan-cam/swipe';

import styles from './fan-video-viewer.module.css';

import type { ReactNode } from 'react';

const editableControls = 'input,select,textarea';

export type FanVideoItem = {
  id: number;
  videoUrl?: string | null;
  posterUrl?: string | null;
  externalUrl?: string | null;
  caption?: string | null;
};

export function FanVideoViewer<T extends FanVideoItem>({
  items,
  index,
  onClose,
  onSelect,
  renderActions,
}: {
  items: readonly T[];
  index: number;
  onClose: () => void;
  onSelect: (index: number) => void;
  renderActions: (item: T) => ReactNode;
}) {
  const t = useTranslations('fanCam');
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const item = items[index];
  if (!item) return null;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.viewer}
          onKeyDown={(event) => {
            if (event.target instanceof HTMLElement && event.target.closest(editableControls))
              return;
            const offset =
              event.key === 'ArrowDown' || event.key === 'ArrowRight'
                ? 1
                : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
                  ? -1
                  : 0;
            if (offset) {
              event.preventDefault();
              onSelect(Math.max(0, Math.min(items.length - 1, index + offset)));
            }
          }}
          onTouchStart={(event) => {
            const touch = event.touches[0];
            gesture.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchEnd={(event) => {
            const touch = event.changedTouches[0];
            const origin = gesture.current;
            gesture.current = null;
            if (touch && origin)
              onSelect(
                swipedVideo(
                  index,
                  items.length,
                  touch.clientX - origin.x,
                  touch.clientY - origin.y,
                ),
              );
          }}
        >
          <Dialog.Title className="sr-only">{t('viewer.title')}</Dialog.Title>
          <Dialog.Description className="sr-only">{t('viewer.description')}</Dialog.Description>
          <Dialog.Close
            className={`${styles.button} ${styles.close}`}
            aria-label={t('viewer.close')}
          >
            <X aria-hidden="true" />
          </Dialog.Close>
          <div className={styles.media}>
            {item.videoUrl ? (
              <video
                key={item.id}
                src={item.videoUrl}
                poster={item.posterUrl ?? undefined}
                autoPlay
                muted
                playsInline
                controls
                loop
                preload="metadata"
                aria-label={item.caption || t('viewer.title')}
              >
                <track kind="captions" />
              </video>
            ) : item.externalUrl ? (
              <a
                className={styles.external}
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer ugc"
              >
                {t('viewer.external')}
              </a>
            ) : (
              <p>{t('viewer.unavailable')}</p>
            )}
          </div>
          <div className={styles.copy}>
            <p>{item.caption}</p>
            <div key={item.id} className={styles.actions}>
              {renderActions(item)}
            </div>
            <p className={styles.position} aria-live="polite">
              {t('viewer.position', { current: index + 1, total: items.length })}
            </p>
          </div>
          <nav className={styles.navigation} aria-label={t('viewer.navigation')}>
            <button
              type="button"
              className={styles.button}
              disabled={index === 0}
              aria-label={t('viewer.previous')}
              onClick={() => onSelect(index - 1)}
            >
              <ChevronUp aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={index >= items.length - 1}
              aria-label={t('viewer.next')}
              onClick={() => onSelect(index + 1)}
            >
              <ChevronDown aria-hidden="true" />
            </button>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
