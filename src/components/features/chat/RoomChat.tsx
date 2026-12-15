'use client';

import { ArrowUpRight, Maximize2, MessageCircle, Minimize2, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Dialog } from 'radix-ui';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import styles from './chat.module.css';
import {
  readMode,
  readSession,
  saveMode,
  saveSession,
  type ChatDraft,
  type ChatMode,
  type ChatPosition,
} from './session';
import { useChat } from './use-chat';
import { useChatMotion } from './use-chat-motion';
import { useChatViewport } from './use-chat-viewport';
import { useScene } from './use-scene';
import { useUnread } from './use-unread';
import { useWindowResize } from './use-window-resize';

import type { Locale } from '@/i18n/config';

const Pane = dynamic(() => import('./RoomPane').then((module) => module.RoomPane));
const desktop = '(min-width: 64rem)';
const wide = '(min-width: 77rem)';
function subscribe(listener: () => void) {
  const queries = [window.matchMedia(desktop), window.matchMedia(wide)];
  for (const media of queries) media.addEventListener('change', listener);
  return () => {
    for (const media of queries) media.removeEventListener('change', listener);
  };
}
const viewport = () =>
  window.matchMedia(wide).matches
    ? 'wide'
    : window.matchMedia(desktop).matches
      ? 'desktop'
      : 'mobile';

type RoomProps = { demo: boolean; locale: Locale; questions: boolean; account: boolean };

export function RoomChat(props: RoomProps) {
  const t = useTranslations('chat');
  const pathname = usePathname();
  const home = pathname === `/${props.locale}` || pathname === `/${props.locale}/`;
  const previousPath = useRef<string | null>(null);
  const [mode, setMode] = useState<ChatMode | null>(null);
  const dock = useRef<HTMLElement>(null);
  const layout = useSyncExternalStore(subscribe, viewport, () => 'mobile');
  const expanded = mode === 'expanded';
  const modal = expanded && layout !== 'wide';
  useChatViewport(pathname, home);
  const { handles, compact } = useWindowResize(dock, mode, layout === 'mobile');
  const panel = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const focusReply = useRef(false);

  useLayoutEffect(() => {
    // Only a direct visit to the homepage restores the window. Keep the
    // launcher across page changes, even while the next page is streaming.
    if (previousPath.current !== pathname) {
      const firstVisit = previousPath.current === null;
      previousPath.current = pathname;
      restoreFocus.current = false;
      focusReply.current = false;
      if (firstVisit && home) {
        // The layout snapshot still uses the server default during hydration.
        setMode(readMode(window.matchMedia('(min-width: 48rem)').matches ? 'window' : 'closed'));
      } else setMode('closed');
    }
    const followHash = () => {
      if (window.location.hash === '#chat') setMode('expanded');
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, [home, pathname]);

  useEffect(() => {
    if (expanded) return;
    // A floating window can obscure an already-visible link, which the
    // browser's automatic scrolling on Tab would otherwise leave in place.
    const reveal = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.matches(':focus-visible') ||
        !target.closest('main,footer') ||
        target.closest('dialog,[role="dialog"]')
      )
        return;
      const windowBox = dock.current?.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      if (
        windowBox &&
        box.bottom > windowBox.top &&
        box.right > windowBox.left &&
        box.top < windowBox.bottom
      ) {
        target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
      }
    };
    document.addEventListener('focusin', reveal);
    return () => document.removeEventListener('focusin', reveal);
  }, [expanded]);

  useLayoutEffect(() => {
    if (!restoreFocus.current || modal) return;
    // The pane is code-split. Wait for the new controls to be committed,
    // including the first time a saved, closed window is reopened.
    const frame = requestAnimationFrame(() => {
      restoreFocus.current = false;
      const buttons = dock.current?.querySelectorAll<HTMLButtonElement>('[data-chat-primary]');
      if (buttons)
        Array.from(buttons)
          .find((button) => button.offsetWidth)
          ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [modal, mode]);

  const { animate: animateMode, attach, overlay } = useChatMotion(mode, dock, panel);
  function change(next: ChatMode, focus = true) {
    if (!focus) commit(next, false);
    else animateMode(next, () => commit(next, true));
  }
  function commit(next: ChatMode, focus: boolean) {
    if (next !== 'expanded' && window.location.hash === '#chat') {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      );
    }
    if (next !== 'expanded') focusReply.current = false;
    if (focus && home) saveMode(next);
    restoreFocus.current = focus;
    setMode(next);
  }

  const closed = mode === 'closed';
  const scene = useScene(props.demo && mode !== null, closed);
  const chat = useChat(mode !== null && !closed, scene.lines);
  const unread = useUnread(closed, chat.page);
  const count = unread.count + scene.unread;
  const viewer = chat.page?.viewer.id;
  const [session, setSession] = useState(() => readSession(viewer ?? null));
  if (viewer !== undefined && session.viewer !== viewer) setSession(readSession(viewer));
  useEffect(() => {
    if (session.viewer === viewer) saveSession(session);
  }, [session, viewer]);
  if (chat.missing || unread.missing) return null;
  const toggleLabel = expanded ? t('restore') : t('expand');
  const dismiss = () => change(expanded && home ? 'window' : 'closed');
  const leave = () => {
    if (modal) change('closed', false);
  };
  const last = chat.timeline.at(-1);
  const preview = chat.reconnecting
    ? t('reconnecting')
    : !chat.page
      ? t('loading')
      : !last
        ? t('empty')
        : last.pending
          ? t('pending')
          : last.text;
  const previewName =
    last && !last.pending && !chat.reconnecting
      ? 'isOfficial' in last && last.isOfficial
        ? t('official')
        : last.nickname
      : undefined;
  const canReply = chat.page?.viewer.canPost && previewName;
  function openPreview() {
    if (canReply && last) {
      focusReply.current = true;
      const replyTo = last.id;
      setSession((current) => ({
        ...current,
        draft:
          current.draft.replyTo === replyTo ? current.draft : { text: current.draft.text, replyTo },
        position: null,
      }));
    }
    change('expanded');
  }

  function dismissInner(event: KeyboardEvent) {
    const dismiss = (panel.current ?? dock.current)?.querySelector<HTMLButtonElement>(
      '[data-chat-dismiss]',
    );
    if (!dismiss && !event.isComposing) return false;
    event.preventDefault();
    if (!event.isComposing) dismiss?.click();
    return true;
  }

  const room = (
    <div className={styles.pane}>
      <div className={styles.heading}>
        <div className={styles.row}>
          <h2>{t('title')}</h2>
          <button
            type="button"
            data-chat-primary=""
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={() => change(expanded ? 'window' : 'expanded')}
          >
            {expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
          </button>
          <button
            type="button"
            aria-label={t('close')}
            title={t('close')}
            onClick={() => change('closed')}
          >
            <X aria-hidden />
          </button>
        </div>
        {props.questions && expanded && (
          <Link href={`/${props.locale}/questions`} onClick={leave} prefetch={false}>
            {t('ask')} <ArrowUpRight aria-hidden />
          </Link>
        )}
      </div>
      {compact ? (
        <button type="button" className={styles.snippet} onClick={openPreview}>
          <span dir="auto">
            {canReply && <span className="sr-only">{t('quote')} </span>}
            {previewName && (
              <b>
                <bdi>{previewName}</bdi> {last && 'demo' in last && <small>{t('demo')} </small>}
              </b>
            )}
            {preview}
          </span>
        </button>
      ) : (
        <Pane
          key={String(chat.page?.viewer.id)}
          locale={props.locale}
          account={props.account}
          chat={chat}
          focusReply={focusReply}
          close={leave}
          draft={session.draft}
          onDraft={(draft: ChatDraft) => setSession((current) => ({ ...current, draft }))}
          onSent={(key: string) =>
            setSession((current) =>
              current.draft.clientKey === key
                ? { ...current, draft: { text: '' }, position: null }
                : current,
            )
          }
          savedPosition={session.position}
          remember={(position: ChatPosition | null) =>
            setSession((current) => ({ ...current, position }))
          }
        />
      )}
    </div>
  );
  return (
    <aside
      id="chat"
      ref={dock}
      hidden={mode === null}
      className={styles.dock}
      data-chat={mode ?? 'closed'}
      aria-label={t('title')}
    >
      {closed || mode === null ? (
        <button
          type="button"
          className={styles.launch}
          data-chat-primary=""
          aria-label={home ? t('open') : t('expand')}
          title={t('title')}
          aria-describedby={count ? 'chat-unread' : undefined}
          onClick={() => change(home ? 'window' : 'expanded')}
        >
          <MessageCircle aria-hidden />
          {count > 0 && (
            <span id="chat-unread" className={styles.unread} role="status">
              <span aria-hidden>{count > 99 ? '99+' : count}</span>
              <span className="sr-only">{t('new', { count })}</span>
            </span>
          )}
        </button>
      ) : modal ? (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) dismiss();
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} ref={overlay} />
            <Dialog.Content
              className={styles.modal}
              ref={attach}
              aria-describedby={undefined}
              onEscapeKeyDown={dismissInner}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              <Dialog.Title className="sr-only">{t('title')}</Dialog.Title>
              {room}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <div
          className={styles.frame}
          onKeyDownCapture={(event) => {
            if (event.key === 'Escape' && !dismissInner(event.nativeEvent)) {
              event.preventDefault();
              dismiss();
            }
          }}
        >
          {handles}
          {room}
        </div>
      )}
    </aside>
  );
}
