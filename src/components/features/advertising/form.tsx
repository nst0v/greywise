'use client';

import { useState } from 'react';

import { advertisingCopy } from '@/modules/advertising/copy';

import styles from './page.module.css';

import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export function AdvertisingForm({ locale, token }: { locale: Locale; token: string }) {
  const copy = advertisingCopy(locale);
  const [status, setStatus] = useState<'idle' | 'pending' | 'sent' | 'error'>('idle');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'pending') return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('pending');
    try {
      const response = await fetch('/api/advertising', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(data), locale, token }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error('lead_failed');
      setStatus('sent');
      form.reset();
    } catch {
      setStatus('error');
    }
  }
  if (status === 'sent') return <p role="status">{copy.sent}</p>;
  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <label>
        {copy.company}
        <input name="company" maxLength={200} required autoComplete="organization" />
      </label>
      <label>
        {copy.contactName}
        <input name="contactName" maxLength={200} required autoComplete="name" />
      </label>
      <label>
        {copy.email}
        <input name="email" type="email" maxLength={254} required autoComplete="email" />
      </label>
      <label>
        {copy.message}
        <textarea name="message" minLength={10} maxLength={5000} rows={5} required />
      </label>
      <label className={styles.trap} aria-hidden="true">
        {copy.website}
        <input name="website" defaultValue="" tabIndex={-1} autoComplete="off" />
      </label>
      <p>{copy.privacy}</p>
      {status === 'error' ? <p role="alert">{copy.error}</p> : null}
      <button className="pill-button" type="submit" disabled={status === 'pending'}>
        {status === 'pending' ? copy.sending : copy.send}
      </button>
    </form>
  );
}
