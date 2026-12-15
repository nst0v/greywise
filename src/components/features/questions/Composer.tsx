'use client';

import { LoaderCircle, MessageCircleCheck, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';

import { RulesAcceptance } from '@/components/features/safety/tools';
import { CelebrationToast } from '@/components/ui/celebration-toast';
import { PillButton } from '@/components/ui/primitives';
import { questionsHref } from '@/modules/questions/paths';

import { useQuestionMutation } from './api';
import styles from './questions.module.css';
import { QuotaTimer } from './QuotaTimer';

import type { Locale } from '@/i18n/config';
import type { QuestionPage } from '@/modules/questions/read';
import type { ReactNode } from 'react';

export function Composer({
  locale,
  viewer,
  children,
}: {
  locale: Locale;
  viewer: QuestionPage['viewer'];
  children: ReactNode;
}) {
  const t = useTranslations('questions');
  const closeLabel = useTranslations('forum')('close');
  const [sent, setSent] = useState<string | null>(null);
  const dismiss = useCallback(() => setSent(null), []);
  const key = useRef<string | null>(null);
  const [body, setBody] = useState('');
  const submit = useQuestionMutation(() => {
    setSent(key.current);
    key.current = null;
    setBody('');
  });
  const { quota } = viewer;
  if (!viewer.id || !quota)
    return (
      <div className={styles.guest}>
        <PillButton
          id="ask"
          href={`/${locale}/auth/login?returnTo=${encodeURIComponent(questionsHref(locale, { section: 'ask' }))}`}
        >
          {t('signIn')}
        </PillButton>
        {children}
      </div>
    );
  if (!viewer.canPost)
    return (
      <div className={styles.guest}>
        <p id="ask">{t('blocked')}</p>
        {children}
      </div>
    );
  const locked = !quota.remaining;
  const label = submit.isPending ? t('sending') : t('publish');
  return (
    <>
      <section className={styles.ask} id="ask" aria-label={t('ask')}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (locked || submit.isPending || !body.trim()) return;
            key.current ??= crypto.randomUUID();
            submit.mutate({
              action: 'submit',
              data: { language: locale, body, requestId: key.current },
            });
          }}
        >
          <div className={styles.controls}>
            <label htmlFor="question-text">
              <strong>{t('write')}</strong>
            </label>
            <small>
              {t('quota')} · {quota.remaining}/2
            </small>
          </div>
          <div className={styles.field}>
            <textarea
              id="question-text"
              rows={3}
              value={body}
              placeholder={t('placeholder')}
              maxLength={600}
              required
              disabled={locked || submit.isPending}
              aria-describedby={locked && quota.next ? 'question-reset' : undefined}
              onChange={(event) => {
                key.current = null;
                setBody(event.target.value);
                submit.reset();
              }}
            />
            <button
              type="submit"
              className={styles.send}
              disabled={locked || !body.trim() || submit.isPending}
              aria-label={label}
              title={label}
            >
              {submit.isPending ? (
                <LoaderCircle aria-hidden size={21} />
              ) : (
                <Send aria-hidden size={21} />
              )}
            </button>
            {locked && quota.next && <QuotaTimer next={quota.next} />}
          </div>
          {submit.error && !locked ? (
            <p role="alert">
              {submit.error.message === 'rules'
                ? t('rules')
                : submit.error.message === 'validation'
                  ? t('validation')
                  : t('error')}
            </p>
          ) : null}
        </form>
        {submit.error?.message === 'rules' ? <RulesAcceptance locale={locale} /> : null}
      </section>
      {sent && (
        <CelebrationToast
          key={sent}
          art={
            <span className={styles.stamp}>
              <MessageCircleCheck aria-hidden size={26} />
            </span>
          }
          title={t('sent')}
          closeLabel={closeLabel}
          onDismiss={dismiss}
          duration={5000}
        />
      )}
    </>
  );
}
