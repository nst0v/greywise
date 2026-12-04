'use client';

import { LockKeyhole, Pin } from 'lucide-react';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';

import { BadgeChips } from '@/components/features/badges/BadgeChips';

import styles from './forum.module.css';
import { ReviewNotice } from './review-notice';

import type { Locale } from '@/i18n/config';
import type { ForumThreadSummary } from '@/modules/forum/types';

export function forumDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}
export function threadHref(id: number, locale: Locale) {
  return `/${locale}/community/t/${id}-discussion`;
}

export function ThreadRow({ thread, locale }: { thread: ForumThreadSummary; locale: Locale }) {
  const t = useTranslations('forum');
  return (
    <li className={`${styles.thread} ${thread.isOfficial ? styles.official : ''}`}>
      <div className={styles.meta}>
        {thread.isPinned ? (
          <span className={styles.label}>
            <Pin size={14} aria-hidden="true" />
            {t('pinned')}
          </span>
        ) : null}
        {thread.isOfficial ? <span className={styles.label}>{t('official')}</span> : null}
        {thread.isLocked ? (
          <span>
            <LockKeyhole size={14} aria-hidden="true" />
            {t('locked')}
          </span>
        ) : null}
        {thread.category.slug && thread.category.title && (
          <NextLink href={`/${locale}/community/${thread.category.slug}`}>
            {thread.category.title}
          </NextLink>
        )}
      </div>
      <ReviewNotice
        status={thread.moderationStatus}
        reason={thread.moderationReason}
        minutes={thread.averageReviewMinutes}
      />
      <h2>
        <NextLink href={threadHref(thread.id, locale)}>{thread.title}</NextLink>
      </h2>
      <div className={styles.meta}>
        <span>{`@${thread.author.nickname}`}</span>
        <BadgeChips badges={thread.author.badges} />
        <span>{t('replies', { count: thread.repliesCount })}</span>
        <span>{t('reactions', { count: thread.reactionsCount })}</span>
        <span>{t('views', { count: thread.viewsCount })}</span>
        <time dateTime={thread.lastPostAt ?? thread.createdAt}>
          {forumDate(thread.lastPostAt ?? thread.createdAt, locale)}
        </time>
      </div>
    </li>
  );
}
