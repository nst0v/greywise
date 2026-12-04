'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { safetyActions } from '@/modules/safety/schemas';
import { reportReasons } from '@/modules/schema/community-constants';

import styles from './ModerationConsole.module.css';
import { moderationCopy } from './ModerationCopy';

import type { Locale } from '@/i18n/config';
import type { SafetyContext, SafetyQueue, ReportTarget } from '@/modules/safety/read';
import type { SafetyAction } from '@/modules/safety/schemas';

const queueKinds = ['reports', 'content', 'appeals'] as const;
const reportStates = ['pending', 'reviewing', 'resolved', 'dismissed'] as const;
type QueueRow = {
  id: number;
  collection?: string;
  reportId?: number;
  message?: string;
  summary?: string;
  reason?: unknown;
  priority?: number;
  status?: string;
  canReview?: boolean;
  originalReason?: string;
  originalCollection?: string;
  originalTargetId?: number;
  createdAt: string;
};
async function request(action: string, input: object, post = false): Promise<unknown> {
  const response = await fetch(
    `/api/safety/${action}${post ? '' : `?${new URLSearchParams(Object.entries(input).map(([k, v]) => [k, String(v)]))}`}`,
    {
      method: post ? 'POST' : 'GET',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
      ...(post
        ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }
        : {}),
    },
  );
  if (!response.ok) throw new Error('moderation_request_failed');
  return response.json();
}
export function ModerationConsole({
  initialQueue,
  templates,
  locale,
}: {
  initialQueue: SafetyQueue;
  templates: { id: number; title: string; body: string }[];
  locale: Locale;
}) {
  const t = moderationCopy[locale];
  const [queue, setQueue] = useState<SafetyQueue>(initialQueue);
  const [kind, setKind] = useState<'reports' | 'content' | 'appeals'>('reports');
  const [reasonFilter, setReasonFilter] = useState('');
  const [status, setStatus] = useState('pending');
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState(t.defaultReason as string);
  const [template, setTemplate] = useState('');
  const [context, setContext] = useState<SafetyContext | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const rows: QueueRow[] = queue.docs;
  function signalLabels(value: unknown): string {
    if (typeof value === 'string' && value in t.reasons)
      return t.reasons[value as keyof typeof t.reasons];
    if (!Array.isArray(value)) return '';
    return [
      ...new Set(
        value.flatMap((item) => {
          const category: unknown =
            item && typeof item === 'object' ? Reflect.get(item, 'category') : undefined;
          return typeof category === 'string' && category in t.signals
            ? [t.signals[category as keyof typeof t.signals]]
            : [];
        }),
      ),
    ].join(', ');
  }

  const key = (row: QueueRow) => `${row.collection ?? 'appeal'}:${row.id}`;
  const selectedTargets = [
    ...new Map(
      rows
        .filter((row) => selected.includes(key(row)))
        .flatMap((row) =>
          row.collection ? [{ collection: row.collection, id: row.id } as ReportTarget] : [],
        )
        .map((target) => [`${target.collection}:${target.id}`, target]),
    ).values(),
  ];
  async function load(page = 1, nextKind = kind) {
    setBusy(true);
    setMessage('');
    try {
      setQueue(
        (await request('queue', {
          locale,
          page,
          kind: nextKind,
          status,
          ...(reasonFilter ? { reason: reasonFilter } : {}),
        })) as SafetyQueue,
      );
      setSelected([]);
      setContext(null);
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }
  async function showContext(row: QueueRow) {
    if (!row.collection) return;
    setBusy(true);
    setMessage('');
    try {
      setContext(
        (await request('context', {
          locale,
          collection: row.collection,
          id: row.id,
        })) as SafetyContext,
      );
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }
  async function resolve(action: SafetyAction, targets = selectedTargets) {
    if (!targets.length || !reason.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      await request(
        'resolve',
        { targets, action, reason, locale, ...(template ? { template: Number(template) } : {}) },
        true,
      );
      await load(queue.page);
      setMessage(t.done);
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }
  async function review(id: number, decision: 'approved' | 'rejected') {
    setBusy(true);
    setMessage('');
    try {
      await request('review-appeal', { id, decision, reason, locale }, true);
      await load(queue.page);
      setMessage(t.done);
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={styles.main} aria-labelledby="moderation-title">
      <h1 id="moderation-title">{t.title}</h1>
      <p>{t.privacy}</p>
      <nav className={styles.row} aria-label={t.title}>
        {queueKinds.map((value) => (
          <button
            key={value}
            aria-pressed={kind === value}
            disabled={busy}
            onClick={() => {
              setKind(value);
              void load(1, value);
            }}
          >
            {t[value]}
          </button>
        ))}
      </nav>
      <form
        className={styles.filters}
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        {kind === 'reports' && (
          <>
            <label>
              {t.filters}
              <select
                value={reasonFilter}
                onChange={(event) => setReasonFilter(event.target.value)}
              >
                <option value="">{t.any}</option>
                {reportReasons.map((value) => (
                  <option key={value} value={value}>
                    {t.reasons[value]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.status}
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                {reportStates.map((value) => (
                  <option value={value} key={value}>
                    {t[value]}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <button disabled={busy} type="submit">
          {busy ? t.loading : t.load}
        </button>
      </form>
      <p role="status">{message}</p>
      <div className={styles.workspace}>
        <section className={styles.queue} aria-label={t[kind]} aria-busy={busy}>
          {kind !== 'appeals' && rows.length > 0 && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={rows.every((row) => selected.includes(key(row)))}
                onChange={(event) =>
                  setSelected(event.target.checked ? [...new Set(rows.map(key))] : [])
                }
              />
              {t.all}
            </label>
          )}
          {!rows.length && <p>{t.empty}</p>}
          {rows.map((row, index) => (
            <article key={`${key(row)}:${row.reportId ?? index}`} className={styles.item}>
              {kind === 'appeals' ? (
                <>
                  <p>{row.message}</p>
                  <p>{row.originalReason}</p>
                  {row.originalCollection && row.originalTargetId && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void showContext({
                          ...row,
                          collection: row.originalCollection,
                          id: row.originalTargetId ?? 0,
                        })
                      }
                    >
                      {t.details}
                    </button>
                  )}
                  <p>{reason}</p>
                  {row.canReview ? (
                    <div className={styles.row}>
                      <button
                        disabled={busy || !reason.trim()}
                        onClick={() => void review(row.id, 'approved')}
                      >
                        {t.appealApprove}
                      </button>
                      <button
                        disabled={busy || !reason.trim()}
                        onClick={() => void review(row.id, 'rejected')}
                      >
                        {t.appealReject}
                      </button>
                    </div>
                  ) : (
                    <p>{t.second}</p>
                  )}
                </>
              ) : (
                <>
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={selected.includes(key(row))}
                      onChange={(event) =>
                        setSelected((values) =>
                          event.target.checked
                            ? [...new Set([...values, key(row)])]
                            : values.filter((value) => value !== key(row)),
                        )
                      }
                    />
                    {t.select} {row.id}
                  </label>
                  <p>{signalLabels(row.reason)}</p>
                  <p className={styles.body}>{row.summary}</p>
                  <div className={styles.row}>
                    <button disabled={busy} onClick={() => void showContext(row)}>
                      {t.details}
                    </button>
                    <button
                      disabled={busy || !reason.trim()}
                      onClick={() =>
                        void resolve(kind === 'content' ? 'approve' : 'hide', [
                          { collection: row.collection, id: row.id } as ReportTarget,
                        ])
                      }
                    >
                      {kind === 'content' ? t.approve : t.hide}
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
          <div className={styles.row}>
            <button disabled={busy || queue.page <= 1} onClick={() => void load(queue.page - 1)}>
              {t.previous}
            </button>
            <button disabled={busy || !queue.hasNextPage} onClick={() => void load(queue.page + 1)}>
              {t.next}
            </button>
          </div>
        </section>
        <aside className={styles.context}>
          <h2>{t.context}</h2>
          {context && (
            <>
              <h3>{context.target.title ?? context.user.nickname}</h3>
              <p className={styles.body}>{context.target.body}</p>
              <div className={styles.images}>
                {context.target.images.map((url) => (
                  <a href={url} key={url} target="_blank" rel="noopener noreferrer">
                    <Image src={url} alt={t.context} width={320} height={320} unoptimized />
                  </a>
                ))}
              </div>
              <details open>
                <summary>{t.surrounding}</summary>
                {context.surrounding.map((post) => (
                  <p key={post.id}>{post.body}</p>
                ))}
              </details>
              <details>
                <summary>{t.history}</summary>
                {context.history.map((post) => (
                  <p key={post.id}>{post.body}</p>
                ))}
              </details>
              <details>
                <summary>{t.earlier}</summary>
                {context.reports.map((report) => (
                  <p key={report.id}>
                    {t.reasons[report.reason]}: {report.details}
                  </p>
                ))}
              </details>
              <details>
                <summary>{t.actions}</summary>
                {context.actions.map((action) => (
                  <p key={action.id}>{action.reason}</p>
                ))}
              </details>
            </>
          )}
        </aside>
      </div>
      <section className={styles.decisions}>
        <label>
          {t.template}
          <select
            value={template}
            onChange={(event) => {
              setTemplate(event.target.value);
              const found = templates.find((item) => item.id === Number(event.target.value));
              if (found) setReason(found.body);
            }}
          >
            <option value="">{t.custom}</option>
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.reason}
          <textarea
            required
            maxLength={2000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <Link href="/admin/collections/moderationTemplates">{t.editTemplates}</Link>
        {kind !== 'appeals' && (
          <>
            <p>
              {t.selected}: {selectedTargets.length}
            </p>
            <div className={styles.row}>
              {safetyActions.map((action) => (
                <button
                  key={action}
                  disabled={busy || !selectedTargets.length || !reason.trim()}
                  onClick={() => void resolve(action)}
                >
                  {t[action]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
