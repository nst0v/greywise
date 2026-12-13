'use client';

import { BadgeCheck, Ellipsis } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import styles from './chat.module.css';

import type { DemoLine } from './use-scene';
import type { ChatEntry, ChatExcerpt, ChatHistory } from '@/modules/chat/model';
import type { KeyboardEvent, MouseEvent } from 'react';

export type ChatLine = ChatEntry | DemoLine;

export function QuotedMessage({
  source,
  id,
}: {
  source?: ChatExcerpt | DemoLine | null;
  id?: string;
}) {
  const t = useTranslations('chat');
  if (!source) return <blockquote id={id}>{t('unavailable')}</blockquote>;
  const demo = 'demo' in source;
  return (
    <blockquote id={id}>
      <strong>
        <bdi>
          {demo ? `@${source.nickname}` : source.isOfficial ? t('official') : source.nickname}
        </bdi>
        {demo && <small>{t('demo')}</small>}
      </strong>
      <span dir="auto" lang={source.language}>
        {source.text}
      </span>
    </blockquote>
  );
}

type Props = {
  entry: ChatLine;
  viewer: ChatHistory['viewer'];
  clock: Intl.DateTimeFormat;
  selected: boolean;
  onReply: (id: ChatLine['id']) => void;
  onOptions: (id: number, trigger: HTMLButtonElement) => void;
};

export function Message({ entry, viewer, clock, selected, onReply, onOptions }: Props) {
  const t = useTranslations('chat');
  const description = useId();
  const demo = 'demo' in entry;
  const mine = !demo && viewer.id === entry.author;
  const official = !demo && entry.isOfficial;
  const name = official ? t('official') : entry.nickname;
  const canReply = viewer.canPost && !entry.pending;
  const hasQuote = !demo && entry.replyTo !== undefined;
  const details = [
    official || demo ? `${description}-badge` : null,
    `${description}-time`,
    hasQuote ? `${description}-quote` : null,
    description,
  ]
    .filter(Boolean)
    .join(' ');

  function click(event: MouseEvent<HTMLDivElement>) {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true))
      return;
    onReply(entry.id);
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) onReply(entry.id);
  }

  return (
    <article
      className={styles.entry}
      data-message={demo ? undefined : entry.id}
      data-chat-demo={demo ? '' : undefined}
      data-mine={mine}
      data-official={official}
    >
      <div
        className={styles.bubble}
        role={canReply ? 'button' : undefined}
        {...(canReply && {
          'data-reply': '',
          tabIndex: 0,
          title: t('quote'),
          'aria-label': t('replyTo', { name }),
          'aria-describedby': details,
          'aria-current': selected,
          onClick: click,
          onKeyDown: keyDown,
        })}
      >
        <div className={styles.byline}>
          <strong className={styles.author}>
            {official && <BadgeCheck id={`${description}-badge`} aria-label={t('verified')} />}
            <bdi>{name}</bdi>
          </strong>
          {demo && <small id={`${description}-badge`}>{t('demo')}</small>}
          <time id={`${description}-time`} dateTime={entry.createdAt}>
            {clock.format(new Date(entry.createdAt))}
          </time>
        </div>
        {hasQuote && <QuotedMessage id={`${description}-quote`} source={entry.replyTo} />}
        <p id={description} lang={entry.language} dir="auto">
          {entry.text}
        </p>
        {entry.pending && <small>{t('pending')}</small>}
      </div>
      {!demo && viewer.id && !mine && (
        <button
          type="button"
          className={styles.options}
          aria-label={t('options')}
          aria-describedby={description}
          onClick={(event) => onOptions(entry.id, event.currentTarget)}
        >
          <Ellipsis aria-hidden />
        </button>
      )}
    </article>
  );
}
