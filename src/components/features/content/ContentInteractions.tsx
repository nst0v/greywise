'use client';

import { useEffect, useState } from 'react';

import { interestStorageKey, storedInterestIds } from '@/modules/public-content/interests';

import type { ContentCopy } from '@/modules/public-content/copy';
import type { ContentInterest } from '@/modules/public-content/types';

const localTime = (value: string, locale: string, zone: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: zone }).format(
    new Date(value),
  );

export function StoredInterests({
  items,
  scope,
  title,
  copy,
}: {
  items: ContentInterest[];
  scope: string;
  title: string;
  copy: ContentCopy;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try {
      setSelected(storedInterestIds(localStorage.getItem(interestStorageKey(scope)), items));
      setSaved(false);
    } catch {
      setSelected([]);
      setSaved(false);
      /* Storage is optional in private browsing. */
    }
  }, [items, scope]);
  return (
    <fieldset className="audience-checklist" data-interest-scope={scope}>
      <legend>{title}</legend>
      {items.map((item) => (
        <label key={item.id}>
          <input
            type="checkbox"
            value={item.id}
            checked={selected.includes(item.id)}
            onChange={() => {
              const next = selected.includes(item.id)
                ? selected.filter((value) => value !== item.id)
                : [...selected, item.id];
              setSelected(next);
              try {
                localStorage.setItem(interestStorageKey(scope), JSON.stringify(next));
                setSaved(true);
              } catch {
                setSaved(false);
              }
            }}
          />
          <span className="audience-checklist__marker" aria-hidden="true" />
          <span>{item.text}</span>
        </label>
      ))}
      {saved ? <p role="status">{copy.audienceSaved}</p> : null}
    </fieldset>
  );
}

export function EventLocalTime({
  startsAt,
  timezone,
  locale,
  copy,
}: {
  startsAt: string;
  timezone: string;
  locale: string;
  copy: ContentCopy;
}) {
  const [viewerZone, setViewerZone] = useState<string>();
  useEffect(() => setViewerZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return (
    <p className="content-local-time">
      {viewerZone && viewerZone !== timezone ? (
        <>
          <span>
            {copy.yourTime}
            {': '}
          </span>
          <time dateTime={startsAt}>
            {localTime(startsAt, locale, viewerZone)} {viewerZone}
          </time>
        </>
      ) : null}
    </p>
  );
}

export function ShareButton({ title, copy }: { title: string; copy: ContentCopy }) {
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle');
  return (
    <span>
      <button
        className="pill-button pill-button--outline"
        type="button"
        onClick={() => {
          void (async () => {
            try {
              if (navigator.share) await navigator.share({ title, url: window.location.href });
              else {
                await navigator.clipboard.writeText(window.location.href);
                setStatus('done');
              }
            } catch {
              setStatus('error');
            }
          })();
        }}
      >
        {copy.share}
      </button>
      {status !== 'idle' ? (
        <span role="status">{status === 'done' ? copy.copied : copy.error}</span>
      ) : null}
    </span>
  );
}
