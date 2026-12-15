'use client';

import { Check, MessageCircle, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { LikeHeart } from '@/components/ui/like-heart';

import type { ContentCopy } from '@/modules/public-content/copy';

export function MutationButton({
  kind: action,
  collection,
  id,
  locale,
  label,
  copy,
  initialActive = false,
  initialCount,
  countLabel,
}: {
  kind: 'discuss' | 'reaction' | 'favorite' | 'attendance';
  collection: string;
  id: number;
  locale: string;
  label: string;
  copy: Pick<ContentCopy, 'error' | 'pending' | 'saved'>;
  initialActive?: boolean;
  initialCount?: number;
  countLabel?: string;
}) {
  const router = useRouter();
  const [active, setActive] = useState(initialActive);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function mutate() {
    setPending(true);
    setError(false);
    try {
      const response = await fetch(`/api/content/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          collection,
          id,
          locale,
          ...(action === 'reaction' ? { type: 'heart' } : {}),
          ...(action === 'discuss' ? {} : { active: !active }),
        }),
      });
      if (response.status === 401) {
        router.push(
          `/${locale}/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`,
        );
        return;
      }
      if (!response.ok) throw new Error('mutation');
      const result: unknown = await response.json();
      if (result && typeof result === 'object') {
        if ('url' in result && typeof result.url === 'string' && /^\/(?!\/)/u.test(result.url))
          router.push(result.url);
        if ('active' in result && typeof result.active === 'boolean') setActive(result.active);
        if (action === 'favorite' && collection === 'posts') router.refresh();
        if ('count' in result && typeof result.count === 'number') setCount(result.count);
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <span className="content-mutation">
      {countLabel && count !== undefined && (
        <span className="event-count" aria-live="polite">
          {countLabel} <strong>{count}</strong>
        </span>
      )}
      <button
        className="pill-button pill-button--outline"
        type="button"
        aria-pressed={action === 'discuss' ? undefined : active}
        disabled={pending}
        onClick={() => {
          void mutate();
        }}
      >
        {action === 'attendance' &&
          (active ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />)}
        {action === 'discuss' && collection === 'events' && <MessageCircle size={18} aria-hidden />}
        {action === 'reaction' && <LikeHeart size={22} liked={active} />}
        {pending ? copy.pending : action === 'favorite' && active ? copy.saved : label}
        {count !== undefined && !countLabel ? <span>{count}</span> : null}
      </button>
      {error ? <span role="alert">{copy.error}</span> : null}
    </span>
  );
}

export function WaitlistForm({
  id,
  locale,
  copy,
}: {
  id: number;
  locale: string;
  copy: ContentCopy;
}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  return (
    <form
      className="content-waitlist"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus('pending');
        void fetch('/api/content/waitlist', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ collection: 'courses', id, locale, email }),
        })
          .then((response) => {
            if (!response.ok) throw new Error('waitlist');
            setStatus('done');
          })
          .catch(() => setStatus('error'));
      }}
    >
      <label>
        {copy.email}
        <input
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={status === 'done' || status === 'pending'}
        />
      </label>
      <button
        className="pill-button pill-button--ink"
        type="submit"
        disabled={status === 'done' || status === 'pending'}
      >
        {status === 'pending' ? copy.pending : copy.waitlist}
      </button>
      {status === 'done' ? (
        <p role="status">{copy.waitlisted}</p>
      ) : status === 'error' ? (
        <p role="alert">{copy.error}</p>
      ) : null}
    </form>
  );
}
