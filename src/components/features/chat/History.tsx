'use client';

import { ArrowDown, BadgeCheck, Ellipsis, Reply } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useMemo, useRef } from 'react';

import styles from './chat.module.css';

import type { ChatPosition } from './session';
import type { useChat } from './use-chat';
import type { Locale } from '@/i18n/config';

type Props = {
  chat: ReturnType<typeof useChat>;
  locale: Locale;
  savedPosition: ChatPosition | null;
  remember: (position: ChatPosition | null) => void;
  actions: (id: number) => void;
  quote: (id: number) => void;
};

export function History({ chat, locale, savedPosition, remember, actions, quote }: Props) {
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
      const item = node.querySelector<HTMLElement>(`[data-message="${savedPosition.id}"]`);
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
    const anchor = [...node.querySelectorAll<HTMLElement>('[data-message]')].find(
      (item) => item.getBoundingClientRect().bottom > top,
    );
    const newest = savedPosition?.newest ?? entries.at(-1)?.id;
    if (anchor && newest)
      remember({
        id: Number(anchor.dataset.message),
        newest,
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
        {timeline.map((entry) =>
          'demo' in entry ? (
            <article key={entry.id} data-chat-demo="" className={styles.entry}>
              <div className={styles.row}>
                <strong className={styles.author}>
                  <bdi>{entry.nickname}</bdi>
                </strong>
                <small>{t('demo')}</small>
                <time dateTime={entry.createdAt}>{clock.format(new Date(entry.createdAt))}</time>
              </div>
              <p lang={entry.language} dir="auto">
                {entry.text}
              </p>
            </article>
          ) : (
            <article
              data-message={entry.id}
              key={entry.id}
              className={styles.entry}
              data-official={entry.isOfficial}
            >
              <div className={styles.row}>
                {entry.isOfficial ? (
                  <strong className={styles.author}>
                    <BadgeCheck aria-hidden />
                    <span className="sr-only">{t('verified')}</span>
                    <span aria-hidden>{t('official')}</span>
                  </strong>
                ) : (
                  <strong className={styles.author}>
                    <bdi>{entry.nickname}</bdi>
                  </strong>
                )}
                <time dateTime={entry.createdAt}>{clock.format(new Date(entry.createdAt))}</time>
                {page?.viewer.canPost && !entry.pending && (
                  <button type="button" aria-label={t('quote')} onClick={() => quote(entry.id)}>
                    <Reply aria-hidden />
                  </button>
                )}
                {page?.viewer.id && page.viewer.id !== entry.author && (
                  <button type="button" aria-label={t('options')} onClick={() => actions(entry.id)}>
                    <Ellipsis aria-hidden />
                  </button>
                )}
              </div>
              {entry.replyTo !== undefined && (
                <blockquote lang={entry.replyTo?.language} dir="auto">
                  {entry.replyTo?.text ?? t('unavailable')}
                </blockquote>
              )}
              <p lang={entry.language} dir="auto">
                {entry.text}
              </p>
              {entry.pending && <small>{t('pending')}</small>}
            </article>
          ),
        )}
      </div>
      {newCount > 0 && (
        <button type="button" className={styles.new} onClick={() => remember(null)}>
          <ArrowDown aria-hidden />
          {t('new', { count: newCount })}
        </button>
      )}
    </div>
  );
}
