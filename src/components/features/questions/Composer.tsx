'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { RulesAcceptance } from '@/components/features/safety/tools';
import { LocalDate } from '@/components/ui/local-date';
import { PillButton } from '@/components/ui/primitives';
import { questionsHref } from '@/modules/questions/paths';

import { useQuestionMutation } from './api';
import styles from './questions.module.css';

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
  const key = useRef<string | null>(null);
  const [body, setBody] = useState('');
  const submit = useQuestionMutation(() => {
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
  return (
    <section className={styles.compose} id="ask" aria-label={t('ask')}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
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
        <textarea
          id="question-text"
          rows={2}
          value={body}
          placeholder={t('placeholder')}
          maxLength={600}
          required
          disabled={submit.isPending}
          onChange={(event) => {
            key.current = null;
            setBody(event.target.value);
            submit.reset();
          }}
        />
        <div className={styles.submit}>
          {children}
          <PillButton type="submit" disabled={!quota.remaining || !body.trim() || submit.isPending}>
            {submit.isPending ? t('sending') : t('publish')}
          </PillButton>
        </div>
        {!quota.remaining && quota.next ? (
          <p>
            {t('reset')} <LocalDate locale={locale} value={quota.next} />
          </p>
        ) : null}
        {submit.isSuccess ? <p role="status">{t('sent')}</p> : null}
        {submit.error ? (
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
  );
}
