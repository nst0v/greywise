'use client';

import { useTranslations } from 'next-intl';

import { LikeHeart } from '@/components/ui/like-heart';

import { useQuestionMutation } from './api';
import styles from './question-actions.module.css';

import type { QuestionItem } from '@/modules/questions/read';

function useQuestionToggle(action: 'like' | 'follow', id: number, saved: boolean) {
  const mutation = useQuestionMutation();
  const data = mutation.isPending ? mutation.variables.data : null;
  return {
    active: data && 'active' in data ? data.active === true : saved,
    pending: mutation.isPending,
    failed: mutation.isError,
    toggle() {
      if (!mutation.isPending) mutation.mutate({ action, data: { id, active: !saved } });
    },
  };
}

function AnswerBell() {
  return (
    <svg
      className={styles.bell}
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15.9 5A6 6 0 0 0 6 9c0 3.1-.7 5-2.2 6.9-.6.8-.2 1.9.9 1.9h14.6c1 0 1.5-1.1.9-1.9-.8-1-1.3-2-1.7-3.1M10 20.5a2.4 2.4 0 0 0 4 0M12 2.9V1.6" />
      <path className={styles.rim} d="M15.9 5C18.6 7.2 17.5 10 18.5 12.8" />
      <path
        className={styles.check}
        pathLength="1"
        strokeWidth="2.3"
        d="m14.1 8.6 2.5 2.4 5.2-5.8"
      />
    </svg>
  );
}

export function QuestionActions({ item }: { item: QuestionItem }) {
  const t = useTranslations('questions');
  const like = useQuestionToggle('like', item.id, item.liked);
  const follow = useQuestionToggle('follow', item.id, item.following);
  const likes = item.likes + Number(like.active) - Number(item.liked);
  const label = t('follow');
  return (
    <>
      <button
        type="button"
        className={styles.like}
        aria-label={`${t('like')} · ${likes}`}
        aria-pressed={like.active}
        aria-disabled={like.pending}
        onClick={like.toggle}
      >
        <LikeHeart liked={like.active} />
        <span>{likes}</span>
      </button>
      {!item.answer || item.following ? (
        <span className={styles.slot} data-label={label}>
          <button
            type="button"
            className={styles.follow}
            aria-label={label}
            aria-pressed={follow.active}
            aria-disabled={follow.pending}
            onClick={follow.toggle}
          >
            <AnswerBell />
            <span className={styles.label}>{label}</span>
          </button>
        </span>
      ) : null}
      {like.failed || follow.failed ? <span role="alert">{t('error')}</span> : null}
    </>
  );
}
