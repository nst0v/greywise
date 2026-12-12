'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { RulesAcceptance } from '@/components/features/safety/tools';
import { LocalDate } from '@/components/ui/local-date';
import { PillButton } from '@/components/ui/primitives';

import { useQuestionMutation } from './api';
import styles from './questions.module.css';

import type { Locale } from '@/i18n/config';
import type { QuestionPage } from '@/modules/questions/read';

export function Composer({ locale, viewer }: { locale: Locale; viewer: QuestionPage['viewer'] }) {
  const t = useTranslations('questions');
  const key = useRef<string | null>(null);
  const [body, setBody] = useState('');
  const [language, setLanguage] = useState(locale);
  const submit = useQuestionMutation(() => {
    key.current = null;
    setBody('');
  });
  const { quota } = viewer;
  if (!viewer.id || !quota)
    return (
      <PillButton id="ask" href={`/${locale}/auth/login`}>
        {t('signIn')}
      </PillButton>
    );
  if (!viewer.canPost) return <p id="ask">{t('blocked')}</p>;
  return (
    <section className={styles.compose} id="ask" aria-label={t('ask')}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          key.current ??= crypto.randomUUID();
          submit.mutate({ action: 'submit', data: { language, body, requestId: key.current } });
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
          rows={3}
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
        <div className={styles.controls}>
          <select
            aria-label={t('language')}
            value={language}
            disabled={submit.isPending}
            onChange={(event) => {
              key.current = null;
              setLanguage(event.target.value === 'uk' ? 'uk' : 'ru');
              submit.reset();
            }}
          >
            <option value="ru">{t('ru')}</option>
            <option value="uk">{t('uk')}</option>
          </select>
          <PillButton type="submit" disabled={!quota.remaining || !body.trim() || submit.isPending}>
            {submit.isPending ? t('sending') : t('publish')}
          </PillButton>
        </div>
        {quota.next ? (
          <p>
            {t('reset')} <LocalDate locale={locale} value={quota.next} />
          </p>
        ) : null}
        {submit.isSuccess ? <p role="status">{t('sent')}</p> : null}
        {submit.error ? (
          <p role="alert">
            {t(
              submit.error.message === 'rules'
                ? 'rules'
                : submit.error.message === 'validation'
                  ? 'validation'
                  : 'error',
            )}
          </p>
        ) : null}
      </form>
      {submit.error?.message === 'rules' ? <RulesAcceptance locale={locale} /> : null}
    </section>
  );
}
