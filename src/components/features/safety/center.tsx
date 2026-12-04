'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import styles from '@/components/features/forum/forum.module.css';

import {
  ReportForm,
  RulesAcceptance,
  safetyRequest,
  SafetyPreferenceButton,
  useSafetyState,
} from './tools';

import type { Locale } from '@/i18n/config';

type History = {
  reports: { id: number; status: string; resolution: string | null }[];
  appeals: { id: number; status: string; resolution: string | null }[];
  actions: { id: number; action: string; reason: string }[];
};
export function SafetyCenter({ locale }: { locale: Locale }) {
  const t = useTranslations('safety');
  const [page, setPage] = useState(1);
  const state = useSafetyState();
  const history = useQuery({
    queryKey: ['safety', 'mine', page],
    queryFn: () =>
      safetyRequest<History & { hasNextPage: boolean }>(`/api/safety/mine?page=${page}`),
    retry: false,
  });
  const statuses: Record<string, string> = {
    pending: t('statuses.pending'),
    reviewing: t('statuses.reviewing'),
    resolved: t('statuses.resolved'),
    dismissed: t('statuses.dismissed'),
    approved: t('statuses.approved'),
    rejected: t('statuses.rejected'),
  };
  return (
    <main className={styles.reading} id="main-content">
      <h1>{t('title')}</h1>
      <RulesAcceptance locale={locale} />
      <section>
        <h2>{t('report')}</h2>
        <ReportForm locale={locale} />
      </section>
      <section>
        <h2>{t('history')}</h2>
        {history.isPending && <p role="status">{t('pending')}</p>}
        {history.isError && <p role="alert">{t('error')}</p>}
        {history.data && (
          <>
            {!history.data.reports.length &&
              !history.data.appeals.length &&
              !history.data.actions.length && <p>{t('empty')}</p>}
            <ul>
              {[...history.data.reports, ...history.data.appeals].map((record, index) => (
                <li key={index}>
                  {statuses[record.status]}
                  {record.resolution && <p>{record.resolution}</p>}
                </li>
              ))}
            </ul>
            {history.data.actions.map((action) => (
              <section key={action.id}>
                <p>{action.reason}</p>
                <AppealForm action={action.id} locale={locale} />
              </section>
            ))}
            <nav className={styles.actions} aria-label={t('history')}>
              {page > 1 && (
                <button className={styles.button} onClick={() => setPage(page - 1)}>
                  {t('previous')}
                </button>
              )}
              {history.data.hasNextPage && (
                <button className={styles.button} onClick={() => setPage(page + 1)}>
                  {t('next')}
                </button>
              )}
            </nav>
          </>
        )}
      </section>
      <section>
        <h2>{t('blocked')}</h2>
        {state.data?.blockedUsers.map((id) => (
          <div key={id}>
            <span>{t('item', { id })}</span>
            <SafetyPreferenceButton kind="block" id={id} locale={locale} />
          </div>
        ))}
      </section>
      <section>
        <h2>{t('muted')}</h2>
        {state.data?.mutedThreads.map((id) => (
          <div key={id}>
            <span>{t('item', { id })}</span>
            <SafetyPreferenceButton kind="mute-thread" id={id} locale={locale} />
          </div>
        ))}
      </section>
    </main>
  );
}
function AppealForm({ action, locale }: { action: number; locale: Locale }) {
  const t = useTranslations('safety');
  const mutation = useMutation({
    mutationFn: (message: string) =>
      safetyRequest('/api/safety/appeal', { action, message, locale }),
  });
  if (mutation.isSuccess) return <p role="status">{t('appealSent')}</p>;
  return (
    <details>
      <summary className={styles.button}>{t('appeal')}</summary>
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
        <button className={styles.button} type="submit" disabled={mutation.isPending}>
          {t('send')}
        </button>
        {mutation.isError && <p role="alert">{t('error')}</p>}
      </form>
    </details>
  );
}
