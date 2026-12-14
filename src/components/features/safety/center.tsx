'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellOff, Flag, History, UserRoundMinus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { LocalDate } from '@/components/ui/local-date';
import { Textarea } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import styles from './center.module.css';
import {
  ReportForm,
  RulesAcceptance,
  safetyRequest,
  SafetyPreferenceButton,
  useSafetyState,
} from './tools';

import type { Locale } from '@/i18n/config';
import type { safetyMine } from '@/modules/safety/read';

type SafetyHistory = Awaited<ReturnType<typeof safetyMine>>;
type OnSent = () => Promise<void>;

export function SafetyCenter({ locale }: { locale: Locale }) {
  const t = useTranslations('safety');
  const [page, setPage] = useState(1);
  const state = useSafetyState();
  const cache = useQueryClient();
  const history = useQuery({
    queryKey: ['safety', 'mine', page],
    queryFn: () => safetyRequest<SafetyHistory>(`/api/safety/mine?page=${page}`),
    retry: false,
  });
  const refresh = () => {
    setPage(1);
    return cache.invalidateQueries({ queryKey: ['safety', 'mine'] });
  };

  return (
    <div className={styles.center}>
      <RulesAcceptance locale={locale} />
      <section>
        <h2>
          <Flag aria-hidden size={20} />
          {t('report')}
        </h2>
        <ReportForm locale={locale} onSent={refresh} />
      </section>
      <section>
        <h2>
          <History aria-hidden size={20} />
          {t('history')}
        </h2>
        {history.isPending && <p role="status">{t('loading')}</p>}
        {history.isError && <LoadError retry={() => void history.refetch()} />}
        {history.data && (
          <>
            <HistoryList data={history.data} locale={locale} onSent={refresh} />
            {(page > 1 || history.data.hasNextPage) && (
              <nav className={styles.actions} aria-label={t('history')}>
                {page > 1 && (
                  <PillButton variant="outline" onClick={() => setPage(page - 1)}>
                    {t('previous')}
                  </PillButton>
                )}
                {history.data.hasNextPage && (
                  <PillButton variant="outline" onClick={() => setPage(page + 1)}>
                    {t('next')}
                  </PillButton>
                )}
              </nav>
            )}
          </>
        )}
      </section>
      {state.isPending && <p role="status">{t('loading')}</p>}
      {state.isError && <LoadError retry={() => void state.refetch()} />}
      {state.data && (
        <>
          <PreferenceList ids={state.data.blockedUsers} kind="block" locale={locale} />
          <PreferenceList ids={state.data.mutedThreads} kind="mute-thread" locale={locale} />
        </>
      )}
    </div>
  );
}

function LoadError({ retry }: { retry: () => void }) {
  const t = useTranslations('safety');
  return (
    <div className={styles.actions}>
      <p role="alert">{t('loadError')}</p>
      <PillButton variant="outline" onClick={retry}>
        {t('retry')}
      </PillButton>
    </div>
  );
}

function PreferenceList({
  ids,
  kind,
  locale,
}: {
  ids: number[];
  kind: 'block' | 'mute-thread';
  locale: Locale;
}) {
  const t = useTranslations('safety');
  const [limit, setLimit] = useState(10);
  const blocked = kind === 'block';
  const Icon = blocked ? UserRoundMinus : BellOff;
  return (
    <section>
      <h2>
        <Icon aria-hidden size={20} />
        {blocked ? t('blocked') : t('muted')}
      </h2>
      {!ids.length ? (
        <p className={styles.hint}>{blocked ? t('noneBlocked') : t('noneMuted')}</p>
      ) : (
        <ul className={styles.list}>
          {ids.slice(0, limit).map((id) => (
            <li className={styles.row} key={id}>
              <span>{blocked ? t('member', { id }) : t('thread', { id })}</span>
              <SafetyPreferenceButton kind={kind} id={id} locale={locale} compact />
            </li>
          ))}
        </ul>
      )}
      {limit < ids.length && (
        <PillButton variant="outline" onClick={() => setLimit(limit + 10)}>
          {t('more')}
        </PillButton>
      )}
    </section>
  );
}

function HistoryList({
  data,
  locale,
  onSent,
}: {
  data: SafetyHistory;
  locale: Locale;
  onSent: OnSent;
}) {
  const t = useTranslations('safety');
  const statuses = {
    pending: t('statuses.pending'),
    reviewing: t('statuses.reviewing'),
    resolved: t('statuses.resolved'),
    dismissed: t('statuses.dismissed'),
    approved: t('statuses.approved'),
    rejected: t('statuses.rejected'),
  };
  const entries = [
    ...data.reports.map((report) => ({ ...report, label: t('reportNumber', { id: report.id }) })),
    ...data.appeals.map((appeal) => ({ ...appeal, label: t('appealNumber', { id: appeal.id }) })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!entries.length && !data.actions.length) return <p className={styles.hint}>{t('empty')}</p>;
  return (
    <ul className={styles.list}>
      {entries.map((record) => (
        <li key={record.label}>
          <div className={styles.row}>
            <strong>{record.label}</strong>
            <LocalDate value={record.createdAt} locale={locale} />
          </div>
          <p className={styles.status}>{statuses[record.status]}</p>
          {record.resolution && <p>{record.resolution}</p>}
        </li>
      ))}
      {data.actions.map((action) => (
        <li key={action.id}>
          <div className={styles.row}>
            <strong>{t('decisionNumber', { id: action.id })}</strong>
            <LocalDate value={action.createdAt} locale={locale} />
          </div>
          <p>{action.reason}</p>
          <AppealForm action={action.id} locale={locale} onSent={onSent} />
        </li>
      ))}
    </ul>
  );
}

function AppealForm({
  action,
  locale,
  onSent,
}: {
  action: number;
  locale: Locale;
  onSent: OnSent;
}) {
  const t = useTranslations('safety');
  const mutation = useMutation({
    mutationFn: (message: string) =>
      safetyRequest('/api/safety/appeal', { action, message, locale }),
    onSuccess: onSent,
  });
  if (mutation.isSuccess) return <p role="status">{t('appealSent')}</p>;
  return (
    <details>
      <summary>{t('appeal')}</summary>
      <form
        aria-busy={mutation.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate(String(new FormData(event.currentTarget).get('message')));
        }}
      >
        <Textarea
          label={t('appealNote')}
          name="message"
          rows={3}
          required
          minLength={1}
          maxLength={4000}
        />
        <PillButton type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? t('pending') : t('send')}
        </PillButton>
        {mutation.isError && <p role="alert">{t('error')}</p>}
      </form>
    </details>
  );
}
