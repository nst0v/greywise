'use client';

import { ArrowDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useMemo, useRef } from 'react';

import styles from './chat.module.css';
import { Message, type ChatLine } from './Message';

import type { ChatPosition } from './session';
import type { useChat } from './use-chat';
import type { Locale } from '@/i18n/config';

type Props = {
  chat: ReturnType<typeof useChat>;
  locale: Locale;
  savedPosition: ChatPosition | null;
  remember: (position: ChatPosition | null) => void;
  actions: (id: number, trigger: HTMLButtonElement) => void;
  replyTo?: ChatLine['id'];
  quote: (id: ChatLine['id']) => void;
};

export function History({ chat, locale, savedPosition, remember, actions, quote, replyTo }: Props) {
  const t = useTranslations('chat');
  const { entries, timeline, history, page } = chat;
  const list = useRef<HTMLDivElement>(null);
  const clock = useMemo(
    () => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
    [locale],
  );
  const newCount = savedPosition
    ? entries.filter((entry) => entry.id > savedPosition.newest).length
    : 0;
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const restore = () => {
      if (!savedPosition) {
        node.scrollTop = node.scrollHeight;
        return;
      }
      const { id } = savedPosition;
      const item = node.querySelector<HTMLElement>(
        typeof id === 'number' ? `[data-message="${id}"]` : `[data-chat-demo="${id}"]`,
      );
      if (item) {
        const shift =
          item.getBoundingClientRect().top -
          node.getBoundingClientRect().top -
          savedPosition.offset;
        if (Math.abs(shift) >= 1) node.scrollTop += shift;
      }
    };
    restore();
    const observer = new ResizeObserver(restore);
    observer.observe(node);
    return () => observer.disconnect();
  }, [timeline, savedPosition]);

  function trackPosition() {
    const node = list.current;
    if (!node) return;
    if (node.scrollHeight - node.clientHeight - node.scrollTop < 32) {
      if (savedPosition) remember(null);
      return;
    }
    const top = node.getBoundingClientRect().top;
    const anchor = [...node.querySelectorAll<HTMLElement>('[data-message], [data-chat-demo]')].find(
      (item) => item.getBoundingClientRect().bottom > top,
    );
    if (anchor)
      remember({
        id: anchor.dataset.chatDemo ?? Number(anchor.dataset.message),
        newest: savedPosition?.newest ?? entries.at(-1)?.id ?? 0,
        offset: anchor.getBoundingClientRect().top - top,
      });
  }

  return (
    <div className={styles.body}>
      <div
        ref={list}
        className={styles.list}
        role="region"
        aria-label={t('history')}
        // Scrollable message history must be reachable without a pointer.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onScroll={trackPosition}
      >
        {history.hasNextPage && (
          <button
            className={styles.earlier}
            type="button"
            disabled={history.isFetching}
            onClick={() => void history.fetchNextPage()}
          >
            {t('older')}
          </button>
        )}
        {history.isPending && !chat.reconnecting && (
          <p className={styles.empty} role="status">
            {t('loading')}
          </p>
        )}
        {page && !timeline.length && !chat.reconnecting && (
          <div className={styles.empty}>
            <p>{t('empty')}</p>
            <span>{t('first')}</span>
          </div>
        )}
        {page &&
          timeline.map((entry) => (
            <Message
              key={entry.id}
              entry={entry}
              clock={clock}
              viewer={page.viewer}
              selected={entry.id === replyTo}
              onReply={quote}
              onOptions={actions}
            />
          ))}
      </div>
      {savedPosition && (
        <button
          type="button"
          className={styles.new}
          onClick={() => remember(null)}
          aria-label={newCount ? undefined : t('latest')}
        >
          <ArrowDown aria-hidden />
          {newCount > 0 && t('new', { count: newCount })}
        </button>
      )}
    </div>
  );
}
