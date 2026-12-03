'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import type { Locale } from '@/i18n/config';

export function DiscussionForm({
  id,
  locale,
  copy,
}: {
  id: number;
  locale: Locale;
  copy: { reply: string; body: string; send: string; error: string; sent: string };
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get('body') ?? '').trim();
    if (!body) return;
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/content/comment', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ collection: 'threads', id, locale, body }),
      });
      if (!response.ok) throw new Error('request');
      form.reset();
      setMessage(copy.sent);
      router.refresh();
    } catch {
      setMessage(copy.error);
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="discussion-form" onSubmit={(event) => void submit(event)}>
      <h2>{copy.reply}</h2>
      <label htmlFor="reply-body">{copy.body}</label>
      <textarea id="reply-body" name="body" required maxLength={5000} rows={5} />
      <button className="pill-button" type="submit" disabled={pending}>
        {copy.send}
      </button>
      <p role="status" aria-live="polite">
        {message}
      </p>
    </form>
  );
}
