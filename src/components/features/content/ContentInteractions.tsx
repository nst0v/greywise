'use client';

import { useEffect, useState } from 'react';

import type { ContentCopy } from '@/modules/public-content/copy';

const localTime = (value: string, locale: string, zone: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: zone }).format(
    new Date(value),
  );

export function StoredInterests({
  items,
  title,
  copy,
}: {
  items: string[];
  title: string;
  copy: ContentCopy;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem('greywiese-interests') ?? '[]');
      if (Array.isArray(value))
        setSelected(value.filter((entry): entry is string => typeof entry === 'string'));
    } catch {
      /* Storage is optional in private browsing. */
    }
  }, []);
  return (
    <fieldset className="audience-checklist">
      <legend>{title}</legend>
      {items.map((item) => (
        <label key={item}>
          <input
            type="checkbox"
            checked={selected.includes(item)}
            onChange={() => {
              const next = selected.includes(item)
                ? selected.filter((value) => value !== item)
                : [...selected, item];
              setSelected(next);
              try {
                localStorage.setItem('greywiese-interests', JSON.stringify(next));
                setSaved(true);
              } catch {
                setSaved(false);
              }
            }}
          />
          <span className="audience-checklist__marker" aria-hidden="true" />
          <span>{item}</span>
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
