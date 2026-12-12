'use client';

import { MessageCircle, Reply } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import styles from './chat.module.css';
import { readSession, saveSession, type ChatDraft, type ChatPosition } from './session';
import { useChat } from './use-chat';

import type { Locale } from '@/i18n/config';

const Pane = dynamic(() => import('./RoomPane').then((module) => module.RoomPane));
const wide = '(min-width: 77rem)';
function subscribe(listener: () => void) {
  const media = window.matchMedia(wide);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
const isWide = () => window.matchMedia(wide).matches;

type RoomProps = { locale: Locale; questions: boolean; account: boolean };

export function RoomChat(props: RoomProps) {
  const chat = useChat();
  const [open, setOpen] = useState(false);
  if (chat.missing) return null;
  return (
    <Room key={String(chat.page?.viewer.id)} {...props} chat={chat} open={open} setOpen={setOpen} />
  );
}

function Room({
  chat,
  open,
  setOpen,
  ...props
}: RoomProps & {
  chat: ReturnType<typeof useChat>;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const t = useTranslations('chat');
  const desktop = useSyncExternalStore(subscribe, isWide, () => false);
  useEffect(() => {
    const followHash = () => {
      if (!desktop && window.location.hash === '#chat') setOpen(true);
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, [desktop, setOpen]);
  const viewer = chat.page?.viewer.id;
  const [session, setSession] = useState(() => readSession(viewer ?? null));
  useEffect(() => {
    if (viewer !== undefined) saveSession(session);
  }, [session, viewer]);
  const modal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (desktop) setOpen(false);
    const viewport = window.visualViewport;
    if (!open || desktop || !viewport) return;
    const resize = () => {
      modal.current?.style.setProperty('--chat-viewport', `${viewport.height}px`);
      modal.current?.style.setProperty('--chat-offset', `${viewport.offsetTop}px`);
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, [open, desktop, setOpen]);

  function show(next: boolean) {
    if (!next && window.location.hash === '#chat') {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      );
    }
    setOpen(next);
  }
  const last = chat.entries.at(-1);
  const preview = chat.reconnecting
    ? t('reconnecting')
    : !chat.page
      ? t('loading')
      : !last
        ? t('empty')
        : last.pending
          ? t('pending')
          : last.text;
  const pane = (
    <Pane
      {...props}
      chat={chat}
      close={() => show(false)}
      draft={session.draft}
      onDraft={(draft: ChatDraft) => setSession((current) => ({ ...current, draft }))}
      onSent={(key: string) =>
        setSession((current) =>
          current.draft.clientKey === key ? { ...current, draft: { text: '' } } : current,
        )
      }
      savedPosition={session.position}
      remember={(position: ChatPosition | null) =>
        setSession((current) => ({ ...current, position }))
      }
    />
  );
  return (
    <aside id="chat" className={styles.dock} data-chat="" aria-label={t('title')}>
      {desktop ? (
        pane
      ) : (
        <Dialog.Root open={open} onOpenChange={show}>
          <Dialog.Trigger className={styles.preview}>
            <span className={styles.chatLabel}>
              <MessageCircle aria-hidden />
              {t('short')}
            </span>
            <span className={styles.snippet} dir="auto">
              {preview}
            </span>
            <span className={styles.respond}>
              {t('open')}
              <Reply aria-hidden />
            </span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.modal} ref={modal} aria-describedby={undefined}>
              <Dialog.Title className="sr-only">{t('title')}</Dialog.Title>
              {pane}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </aside>
  );
}
