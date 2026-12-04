'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import styles from '@/components/features/forum/forum.module.css';

import { safetyRequest } from './tools';

import type { Locale } from '@/i18n/config';

export function TokenAppeal({ token, locale }: { token: string; locale: Locale }) {
  const t = useTranslations('safety');
  const mutation = useMutation({
    mutationFn: (message: string) =>
      safetyRequest('/api/safety/appeal-token', { token, message, locale }),
  });
  return (
    <main className={styles.reading} id="main-content">
      <h1>{t('appeal')}</h1>
      {mutation.isSuccess ? (
        <p role="status">{t('appealSent')}</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(String(new FormData(event.currentTarget).get('message')));
          }}
        >
          <label className={styles.field}>
            {t('appealNote')}
            <textarea name="message" required minLength={1} maxLength={4000} />
          </label>
          <button className={styles.button} type="submit" disabled={!token || mutation.isPending}>
            {t('send')}
          </button>
          {mutation.isError && <p role="alert">{t('error')}</p>}
        </form>
      )}
    </main>
  );
}
