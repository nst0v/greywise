'use client';

import { useTranslation } from '@payloadcms/ui';
import { useState } from 'react';
import { z } from 'zod';

import { defaultLocale, isLocale } from '@/i18n/config';

import { badgeAdminCopy } from './badge-admin-labels';
import styles from './badge-admin.module.css';

import type { FormEvent } from 'react';

const optionsSchema = z.object({
  users: z.array(z.object({ id: z.number(), nickname: z.string() })),
  badges: z.array(z.object({ id: z.number(), title: z.string() })),
  events: z.array(z.object({ id: z.number(), title: z.string() })),
});
const importsSchema = z.object({
  imported: z.number(),
  duplicates: z.array(
    z.object({ row: z.number(), code: z.string(), reason: z.enum(['file', 'existing']) }),
  ),
});
const boardSchema = z.object({
  rows: z.array(z.object({ id: z.number(), nickname: z.string(), xp: z.number() })),
});
async function postAdmin(action: string, input: object): Promise<unknown> {
  const response = await fetch(`/api/badges/${action}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error('admin_request_failed');
  return response.json();
}
function useCopy() {
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  return { locale, t: badgeAdminCopy[locale] };
}

export function BadgeAdminTools() {
  const { locale, t } = useCopy();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<z.infer<typeof optionsSchema>>({
    users: [],
    badges: [],
    events: [],
  });
  const [board, setBoard] = useState<z.infer<typeof boardSchema> | null>(null);
  async function loadOptions() {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(
        `/api/badges/admin-options?${new URLSearchParams({ locale, query })}`,
        { cache: 'no-store' },
      );
      if (!response.ok) throw new Error('admin_request_failed');
      setOptions(optionsSchema.parse(await response.json()));
    } catch {
      setMessage(t.failed);
    } finally {
      setPending(false);
    }
  }
  async function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setMessage('');
    try {
      await postAdmin('manual', {
        badgeId: Number(data.get('badgeId')),
        userId: Number(data.get('userId')),
        action: data.get('action'),
      });
      setMessage(t.success);
    } catch {
      setMessage(t.failed);
    } finally {
      setPending(false);
    }
  }
  async function loadBoard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(
        `/api/badges/admin-leaderboard?period=${String(data.get('period'))}`,
        { cache: 'no-store' },
      );
      if (!response.ok) throw new Error('admin_request_failed');
      setBoard(boardSchema.parse(await response.json()));
    } catch {
      setMessage(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className={styles.panel}>
      <h2>{t.manualTitle}</h2>
      <form
        className={styles.form}
        data-testid="badge-manual-form"
        onSubmit={(event) => void manual(event)}
      >
        <label>
          {t.nickname}
          <input
            name="query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={80}
          />
        </label>
        <button
          className="greywiese-admin-button"
          disabled={pending}
          type="button"
          onClick={() => void loadOptions()}
        >
          {t.load}
        </button>
        <label>
          {t.badge}
          <select name="badgeId" required defaultValue="">
            <option value="" disabled>
              {t.badge}
            </option>
            {options.badges.map((badge) => (
              <option value={badge.id} key={badge.id}>
                {badge.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.user}
          <select name="userId" required defaultValue="">
            <option value="" disabled>
              {t.user}
            </option>
            {options.users.map((user) => (
              <option value={user.id} key={user.id}>
                {user.nickname}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.action}
          <select name="action" defaultValue="award">
            <option value="award">{t.award}</option>
            <option value="revoke">{t.revoke}</option>
          </select>
        </label>
        <button
          className="greywiese-admin-button"
          data-testid="badge-manual-submit"
          disabled={pending}
          type="submit"
        >
          {pending ? t.pending : t.submit}
        </button>
      </form>
      <p role="status" aria-live="polite" data-testid="badge-manual-status">
        {message}
      </p>
      <details>
        <summary>{t.leaderboard}</summary>
        <form className={styles.form} onSubmit={(event) => void loadBoard(event)}>
          <label>
            {t.leaderboard}
            <select name="period" defaultValue="all">
              <option value="all">{t.all}</option>
              <option value="weekly">{t.weekly}</option>
            </select>
          </label>
          <button className="greywiese-admin-button" type="submit" disabled={pending}>
            {t.load}
          </button>
        </form>
        {board && (
          <div className={styles.scroll}>
            {board.rows.length ? (
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t.nickname}</th>
                    <th scope="col">{t.xp}</th>
                  </tr>
                </thead>
                <tbody>
                  {board.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.nickname}</td>
                      <td>{row.xp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>{t.empty}</p>
            )}
          </div>
        )}
      </details>
    </section>
  );
}

export function TicketCodeImport() {
  const { locale, t } = useCopy();
  const [options, setOptions] = useState<z.infer<typeof optionsSchema> | null>(null);
  const [result, setResult] = useState<z.infer<typeof importsSchema> | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  async function loadOptions() {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(`/api/badges/admin-options?locale=${locale}`, {
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('admin_request_failed');
      setOptions(optionsSchema.parse(await response.json()));
    } catch {
      setMessage(t.failed);
    } finally {
      setPending(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const csv = data.get('csv');
    if (!(csv instanceof File) || csv.size > 1024 * 1024) {
      setMessage(t.failed);
      return;
    }
    setPending(true);
    setMessage('');
    setResult(null);
    try {
      setResult(
        importsSchema.parse(
          await postAdmin('ticket-import', {
            eventId: Number(data.get('eventId')),
            csv: await csv.text(),
          }),
        ),
      );
      setMessage(t.success);
    } catch {
      setMessage(t.failed);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className={styles.panel}>
      <h2>{t.tickets}</h2>
      <p>{t.csvHelp}</p>
      <button
        className="greywiese-admin-button"
        disabled={pending}
        type="button"
        onClick={() => void loadOptions()}
      >
        {t.load}
      </button>
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <label>
          {t.event}
          <select name="eventId" required defaultValue="">
            <option value="" disabled>
              {t.event}
            </option>
            {options?.events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.csv}
          <input name="csv" type="file" accept=".csv,text/csv,text/plain" required />
        </label>
        <button className="greywiese-admin-button" disabled={pending} type="submit">
          {pending ? t.pending : t.import}
        </button>
      </form>
      <p role="status" aria-live="polite">
        {message}
      </p>
      {result && (
        <div className={styles.scroll}>
          <p>
            {t.imported}: {result.imported}. {t.duplicates}: {result.duplicates.length}
          </p>
          {!!result.duplicates.length && (
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.row}</th>
                  <th scope="col">{t.code}</th>
                  <th scope="col">{t.reason}</th>
                </tr>
              </thead>
              <tbody>
                {result.duplicates.map((duplicate) => (
                  <tr key={duplicate.row}>
                    <td>{duplicate.row}</td>
                    <td>{duplicate.code}</td>
                    <td>{duplicate.reason === 'file' ? t.fileDuplicate : t.existingDuplicate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
