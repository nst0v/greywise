'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { locales, type Locale } from '@/i18n/config';

import { useQuestionMutation } from './api';
import styles from './questions.module.css';

import type { QuestionItem } from '@/modules/questions/read';

export function AnswerEditor({
  locale,
  item,
  canDraftPost,
}: {
  locale: Locale;
  item: QuestionItem;
  canDraftPost: boolean;
}) {
  const t = useTranslations('questions');
  const languageLabels = { ru: t('ru'), uk: t('uk') };
  const edit = useQuestionMutation();
  const canCreatePost = canDraftPost && !item.draftId;
  const input = useRef<HTMLFormElement>(null);
  const draft = (kind: 'post' | 'answer') => {
    const body = input.current ? Object.fromEntries(new FormData(input.current)) : {};
    edit.mutate({ action: 'draft', data: { id: item.id, kind, locale, ...body } });
  };
  return (
    <section className={styles.compose} id="answer">
      <h2>{t('reply')}</h2>
      {!item.draftId ? (
        <form
          ref={input}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            edit.mutate({
              action: 'reply',
              data: { id: item.id, ru: form.get('ru'), uk: form.get('uk') },
            });
          }}
        >
          {locales.map((lang) => (
            <label key={lang}>
              {languageLabels[lang]}
              <textarea
                name={lang}
                lang={lang}
                rows={4}
                required
                maxLength={5000}
                disabled={edit.isPending}
              />
            </label>
          ))}
          <PillButton type="submit" disabled={edit.isPending}>
            {edit.isPending ? t('sending') : t('sendReply')}
          </PillButton>
        </form>
      ) : null}
      <p>{t('editorNote')}</p>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.link}
          disabled={edit.isPending}
          onClick={() => draft('answer')}
        >
          {t('draft')}
        </button>
        {canCreatePost ? (
          <button
            className={styles.link}
            type="button"
            disabled={edit.isPending}
            onClick={() => draft('post')}
          >
            {t('post')}
          </button>
        ) : null}
      </div>
      {edit.error ? (
        <p role="alert">{edit.error.message === 'conflict' ? t('conflict') : t('error')}</p>
      ) : null}
    </section>
  );
}
