'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import NextLink from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import styles from '@/components/features/forum/forum.module.css';
import { ForumSheet } from '@/components/features/forum/sheet';

import type { Locale } from '@/i18n/config';

export async function safetyRequest<T>(path: string, input?: unknown): Promise<T> {
  const response = await fetch(
    path,
    input === undefined
      ? { signal: AbortSignal.timeout(15000) }
      : {
          method: 'POST',
          signal: AbortSignal.timeout(15000),
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(input),
        },
  );
  if (!response.ok) throw new Error('unavailable');
  return response.json() as Promise<T>;
}
type State = {
  id: number;
  blockedUsers: number[];
  mutedThreads: number[];
  rulesAccepted: boolean;
  rulesVersion: string;
};
export function useSafetyState() {
  return useQuery({
    queryKey: ['safety', 'state'],
    queryFn: () => safetyRequest<State>('/api/account/safety'),
    retry: false,
  });
}
export function SafetyLink({ locale }: { locale: Locale }) {
  const t = useTranslations('safety');
  return (
    <nav className="content-actions" aria-label={t('title')}>
      <NextLink className="pill-button pill-button--outline" href={`/${locale}/help`}>
        {t('help')}
      </NextLink>
      <NextLink className="pill-button pill-button--outline" href={`/${locale}/account/safety`}>
        {t('center')}
      </NextLink>
    </nav>
  );
}
export function ReportForm({
  locale,
  collection,
  id,
}: {
  locale: Locale;
  collection?: 'threads' | 'posts_forum' | 'fanUploads' | 'users';
  id?: number;
}) {
  const t = useTranslations('safety');
  const reasons = [
    ['spam', t('reasons.spam')],
    ['harassment', t('reasons.harassment')],
    ['hate', t('reasons.hate')],
    ['privacy', t('reasons.privacy')],
    ['copyright', t('reasons.copyright')],
    ['other', t('reasons.other')],
  ] as const;
  const mutation = useMutation({
    mutationFn: (input: object) =>
      safetyRequest(`/api/safety/${collection ? 'report' : 'report-link'}`, input),
  });
  if (mutation.isSuccess) return <p role="status">{t('sent')}</p>;
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        mutation.mutate({
          locale,
          ...(collection ? { collection, id } : { url: form.get('url') }),
          reason: form.get('reason'),
          details: form.get('details'),
        });
      }}
    >
      {!collection && (
        <label className={styles.field}>
          {t('reportUrl')}
          <input name="url" type="url" required maxLength={2048} />
        </label>
      )}
      <label className={styles.field}>
        {t('reason')}
        <select name="reason">
          {reasons.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        {t('note')}
        <textarea name="details" maxLength={4000} />
      </label>
      <button className={styles.button} type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? t('pending') : t('send')}
      </button>
      {mutation.isError && <p role="alert">{t('error')}</p>}
    </form>
  );
}
export function ReportButton(props: {
  locale: Locale;
  collection: 'threads' | 'posts_forum' | 'fanUploads' | 'users';
  id: number;
}) {
  const t = useTranslations('safety');
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={styles.button} type="button" onClick={() => setOpen(true)}>
        {t('report')}
      </button>
      <ForumSheet open={open} onOpenChange={setOpen} title={t('report')}>
        <ReportForm {...props} />
      </ForumSheet>
    </>
  );
}
export function SafetyPreferenceButton({
  locale,
  kind,
  id,
}: {
  locale: Locale;
  kind: 'block' | 'mute-thread';
  id: number;
}) {
  const t = useTranslations('safety');
  const state = useSafetyState();
  const cache = useQueryClient();
  const active =
    kind === 'block'
      ? state.data?.blockedUsers.includes(id)
      : state.data?.mutedThreads.includes(id);
  const mutation = useMutation({
    mutationFn: () => safetyRequest(`/api/account/${kind}`, { id, locale, active: !active }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['safety'] });
      await cache.invalidateQueries({ queryKey: ['forum'] });
    },
  });
  if (!state.data || (kind === 'block' && state.data.id === id)) return null;
  return (
    <span>
      <button
        className={styles.button}
        type="button"
        aria-pressed={Boolean(active)}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {kind === 'block'
          ? active
            ? t('unblock')
            : t('block')
          : active
            ? t('unmuteThread')
            : t('muteThread')}
      </button>
      {kind === 'block' && <small>{t('blockHint')}</small>}
      {mutation.isError && <span role="alert">{t('error')}</span>}
    </span>
  );
}
export function RulesAcceptance({ locale }: { locale: Locale }) {
  const t = useTranslations('safety');
  const state = useSafetyState();
  const cache = useQueryClient();
  const [accepted, setAccepted] = useState(false);
  const mutation = useMutation({
    mutationFn: () =>
      safetyRequest('/api/account/accept-rules', {
        locale,
        version: state.data?.rulesVersion,
        accepted,
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['safety'] }),
  });
  if (!state.data || state.data.rulesAccepted)
    return mutation.isSuccess ? <p role="status">{t('accepted')}</p> : null;
  return (
    <fieldset className={styles.form}>
      <legend>{t('rulesRequired')}</legend>
      <NextLink href={`/${locale}/rules`} target="_blank" className={styles.button}>
        {t('readRules')}
      </NextLink>
      <label>
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        {t('acceptRules')}
      </label>
      <button
        type="button"
        className={styles.button}
        disabled={!accepted || mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {t('send')}
      </button>
      {mutation.isError && <p role="alert">{t('error')}</p>}
    </fieldset>
  );
}
