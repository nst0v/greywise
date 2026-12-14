import { Pencil, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useRef } from 'react';

import styles from './atlas.module.css';

import type { View } from '@/modules/fan-map/atlas';

export function FullMap({
  children,
  own,
  initial,
  viewRef,
  onEdit,
}: {
  children: (edit: (view: View) => void) => React.ReactNode;
  own: boolean;
  initial: View;
  viewRef: React.RefObject<View | undefined>;
  onEdit: (view: View) => void;
}) {
  const t = useTranslations('badges.atlas');
  const close = useRef<HTMLButtonElement>(null);
  const editing = useRef(false);
  function edit(view: View) {
    editing.current = true;
    onEdit(view);
  }
  return (
    <Dialog.Portal>
      <Dialog.Overlay className={styles.cover} />
      <Dialog.Content
        data-expanded-map=""
        className={styles.expanded}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          close.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (editing.current) event.preventDefault();
        }}
      >
        <header>
          <Dialog.Title>{t('everyone')}</Dialog.Title>
          <Dialog.Close ref={close} aria-label={t('close')}>
            <X size={21} aria-hidden />
          </Dialog.Close>
        </header>
        {children(edit)}
        <button
          type="button"
          data-full-edit=""
          className="pill-button pill-button--ink"
          aria-label={own ? t('move') : undefined}
          onClick={() => edit(viewRef.current ?? initial)}
        >
          {own ? (
            <Pencil size={18} aria-hidden />
          ) : (
            <>
              <Plus size={17} aria-hidden />
              {t('add')}
            </>
          )}
        </button>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
