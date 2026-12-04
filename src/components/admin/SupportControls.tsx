'use client';

import { useState } from 'react';

import { adminSafetyCopy } from '@/modules/admin-safety/copy';

import styles from './admin-safety.module.css';

import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export function SupportControls({ locale, banner = false }: { locale: Locale; banner?: boolean }) {
  const copy = adminSafetyCopy[locale];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(false);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch(`/api/admin-security/${banner ? 'restore' : 'impersonate'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify(
          banner ? {} : { targetId: Number(data.get('targetId')), reason: data.get('reason') },
        ),
      });
      const { z } = await import('zod');
      const result = z
        .object({ ok: z.boolean(), next: z.string().optional() })
        .parse(await response.json());
      if (!response.ok || !result.ok) throw new Error('failed');
      window.location.assign(result.next ?? '/admin');
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className={banner ? styles.banner : styles.panel} aria-label={copy.supportTitle}>
      {banner ? (
        <p>{copy.banner}</p>
      ) : (
        <>
          <h2>{copy.supportTitle}</h2>
          <p>{copy.supportHint}</p>
        </>
      )}
      <form onSubmit={(event) => void submit(event)}>
        {!banner && (
          <>
            <label>
              {copy.target}
              <input name="targetId" type="number" min={1} required />
            </label>
            <label>
              {copy.reason}
              <textarea name="reason" minLength={5} maxLength={500} required />
            </label>
          </>
        )}
        <button className={styles.button} disabled={pending} type="submit">
          {pending ? copy.pending : banner ? copy.restore : copy.impersonate}
        </button>
      </form>
      {error && <p role="alert">{copy.error}</p>}
    </section>
  );
}
