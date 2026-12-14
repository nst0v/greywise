'use client';

import { Bookmark, Check, Link as LinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ReportButton } from '@/components/features/safety/tools';
import { LikeHeart } from '@/components/ui/like-heart';
import { LocalDate } from '@/components/ui/local-date';

import { AnswerEditor } from './AnswerEditor';
import { useQuestionMutation } from './api';
import { QuestionActions } from './QuestionActions';
import styles from './questions.module.css';

import type { Locale } from '@/i18n/config';
import type { QuestionItem, QuestionPage } from '@/modules/questions/read';

const questionTarget = 'fanQuestions';

export function QuestionCard({
  locale,
  item,
  viewer,
  detail = false,
}: {
  locale: Locale;
  item: QuestionItem;
  viewer: QuestionPage['viewer'];
  detail?: boolean;
}) {
  const t = useTranslations('questions');
  const router = useRouter();
  const [copy, setCopy] = useState<'ready' | 'copied' | 'fallback'>('ready');
  const [confirm, setConfirm] = useState(false);
  const mutation = useQuestionMutation((_, command) => {
    if (detail && command.action === 'remove') router.replace(`/${locale}/questions?tab=mine`);
  });
  const url = `/${locale}/questions/${item.id}`;
  const statuses = { visible: t('visible'), pending: t('pending'), hidden: t('hidden') };
  const visible = item.status === 'visible';
  const canReact = visible && viewer.canPost && !item.mine;
  const share = async () => {
    try {
      await navigator.clipboard.writeText(new URL(url, window.location.origin).toString());
      setCopy('copied');
    } catch {
      setCopy('fallback');
    }
  };
  return (
    <article className={styles.card}>
      <header className={styles.meta}>
        <strong>{item.nickname ? `@${item.nickname}` : t('author')}</strong>
        <LocalDate locale={locale} value={item.created} />
        {item.mine ? <span>{statuses[item.status]}</span> : null}
      </header>
      <h2 className={styles.body} lang={item.language === 'other' ? undefined : item.language}>
        {visible && !detail ? (
          <Link href={url} prefetch={false}>
            <span className="hover-underline">{item.body}</span>
          </Link>
        ) : (
          item.body
        )}
      </h2>
      {item.answer ? (
        <div className={styles.answer}>
          <div className={styles.meta}>
            <strong>{t('answer')}</strong>
            <LocalDate value={item.answer.publishedAt} locale={locale} />
          </div>
          {item.answer.body ? <p>{item.answer.body}</p> : null}
          {item.answer.links.map((link) => (
            <Link
              className={styles.link}
              key={link.href}
              href={`/${locale}${link.href}`}
              prefetch={false}
            >
              {link.title}
            </Link>
          ))}
        </div>
      ) : null}
      <div className={styles.actions}>
        {canReact ? (
          <QuestionActions item={item} />
        ) : visible ? (
          <span className={styles.meta}>
            <LikeHeart liked={item.liked} size={26} />
            <span className="sr-only">{t('like')}</span>
            {item.likes}
          </span>
        ) : null}
        {viewer.editor && visible ? (
          <>
            <button
              type="button"
              aria-pressed={item.saved}
              disabled={mutation.isPending}
              className={styles.control}
              onClick={() =>
                mutation.mutate({ action: 'bookmark', data: { id: item.id, active: !item.saved } })
              }
            >
              <Bookmark aria-hidden="true" size={18} className={styles.bookmark} />
              {item.saved ? t('unsave') : t('bookmark')}
            </button>
            {!detail ? (
              <Link className={styles.link} href={`${url}#answer`} prefetch={false}>
                {item.draftId ? t('draft') : t('reply')}
              </Link>
            ) : null}
          </>
        ) : null}
        {!canReact && !detail && visible ? (
          <Link className={styles.link} href={url} prefetch={false}>
            {t('permalink')}
          </Link>
        ) : null}
        {detail && visible ? (
          <button type="button" className={styles.control} onClick={() => void share()}>
            {copy === 'copied' ? (
              <Check size={18} aria-hidden="true" />
            ) : (
              <LinkIcon size={18} aria-hidden="true" />
            )}
            {copy === 'copied' ? t('copied') : t('share')}
          </button>
        ) : null}
        {copy === 'fallback' ? (
          <input
            aria-label={t('share')}
            readOnly
            value={window.location.href}
            onFocus={(event) => event.target.select()}
          />
        ) : null}
        {item.mine && !confirm ? (
          <button type="button" className={styles.link} onClick={() => setConfirm(true)}>
            {t('remove')}
          </button>
        ) : null}
        {detail && viewer.id && !item.mine && visible ? (
          <ReportButton locale={locale} collection={questionTarget} id={item.id} />
        ) : null}
      </div>
      {confirm ? (
        <div role="group" aria-label={t('confirm')}>
          <p>{t('confirm')}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.control} onClick={() => setConfirm(false)}>
              {t('cancel')}
            </button>
            <button
              type="button"
              className={styles.link}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ action: 'remove', data: { id: item.id } })}
            >
              {t('remove')}
            </button>
          </div>
        </div>
      ) : null}
      {mutation.isError ? <p role="alert">{t('error')}</p> : null}
      {detail && visible && viewer.editor ? (
        <AnswerEditor item={item} locale={locale} canDraftPost={viewer.canDraftPost} />
      ) : null}
    </article>
  );
}
