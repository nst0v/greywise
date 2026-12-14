'use client';

import { BadgeCheck, ChevronRight, LockKeyhole, MessageCircle, Pin } from 'lucide-react';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { LocalDate } from '@/components/ui/local-date';
import { Avatar } from '@/components/ui/primitives';

import styles from './directory.module.css';
import { ReviewNotice } from './review-notice';

import type { Locale } from '@/i18n/config';
import type { ForumAuthor, ForumThreadSummary } from '@/modules/forum/types';

export function threadHref(id: number, locale: Locale) {
  return `/${locale}/community/t/${id}-discussion`;
}

export function ForumPortrait({ author, official }: { author: ForumAuthor; official: boolean }) {
  return (
    <span
      className={styles.portrait}
      data-team={official || undefined}
      data-tone={author.id % 3}
      aria-hidden
    >
      {author.nickname ? <Avatar name={author.nickname} /> : <MessageCircle size={20} />}
    </span>
  );
}

export function ThreadRow({
  thread,
  locale,
  showCategory = true,
  directoryQuery,
}: {
  thread: ForumThreadSummary;
  locale: Locale;
  showCategory?: boolean;
  directoryQuery?: string;
}) {
  const t = useTranslations('forum');
  const id = useId();
  const replies = t('replies', { count: thread.repliesCount });
  const nickname = thread.author.nickname;
  return (
    <li className={styles.item}>
      <div className={styles.topic} data-pinned={thread.isPinned || undefined}>
        <ForumPortrait author={thread.author} official={thread.isOfficial} />
        <div className={styles.summary}>
          {thread.isPinned && (
            <span id={id + '-pin'} className={styles.pin}>
              <Pin size={14} aria-hidden />
              {t('pinned')}
            </span>
          )}
          <h2>
            <NextLink
              className={styles.open}
              href={threadHref(thread.id, locale) + (directoryQuery ?? '')}
              scroll={directoryQuery === undefined}
              prefetch={false}
              aria-describedby={
                (thread.isPinned ? id + '-pin ' : '') + id + '-meta ' + id + '-count'
              }
            >
              {thread.title}
            </NextLink>
          </h2>
          <div className={styles.byline} id={id + '-meta'}>
            {nickname && (
              <span className={styles.author}>
                <bdi>{'@' + nickname}</bdi>
                {thread.isOfficial && (
                  <BadgeCheck role="img" aria-label={t('official')} size={16} />
                )}
              </span>
            )}
            {showCategory && thread.category.title && <span>{thread.category.title}</span>}
            <span className={styles.activity}>
              <LocalDate value={thread.lastPostAt ?? thread.createdAt} locale={locale} short />
            </span>
            {thread.isLocked && (
              <span>
                <LockKeyhole size={14} aria-hidden />
                {t('locked')}
              </span>
            )}
          </div>
        </div>
        <span id={id + '-count'} className={styles.count} title={replies}>
          <MessageCircle size={18} aria-hidden />
          <span aria-hidden>{thread.repliesCount}</span>
          <span className="sr-only">{replies}</span>
        </span>
        <ChevronRight className={styles.chevron} size={20} aria-hidden />
      </div>
      <ReviewNotice
        status={thread.moderationStatus}
        reason={thread.moderationReason}
        minutes={thread.averageReviewMinutes}
      />
    </li>
  );
}
