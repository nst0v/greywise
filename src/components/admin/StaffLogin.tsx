'use client';

import Link from 'next/link';
import { useState } from 'react';
import { z } from 'zod';

import { adminSafetyCopy } from '@/modules/admin-safety/copy';

import styles from './admin-safety.module.css';

import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

type Challenge = { enrollment: boolean; secret: string | null; uri: string | null };
const resultSchema = z.object({
  ok: z.boolean(),
  next: z.string().optional(),
  recoveryCodes: z.array(z.string()).optional(),
});
export function StaffLogin({
  locale,
  challenge,
  expired = false,
}: {
  locale: Locale;
  challenge?: Challenge;
  expired?: boolean;
}) {
  const copy = adminSafetyCopy[locale];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(false);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch(challenge ? '/api/admin-security/verify' : '/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify(
          challenge
            ? { code: data.get('code') }
            : { locale, email: data.get('email'), password: data.get('password'), remember: false },
        ),
      });
      const result = resultSchema.parse(await response.json());
      if (!response.ok || !result.ok) throw new Error('failed');
      if (result.recoveryCodes?.length) setRecoveryCodes(result.recoveryCodes);
      else window.location.assign(result.next ?? '/admin');
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <main className={styles.panel} lang={locale}>
      <nav className={styles.languages}>
        <Link href={`${challenge ? '/admin/security' : '/admin/login'}?locale=ru`} lang="ru">
          {copy.russian}
        </Link>
        <Link href={`${challenge ? '/admin/security' : '/admin/login'}?locale=uk`} lang="uk">
          {copy.ukrainian}
        </Link>
      </nav>
      <h1>
        {recoveryCodes.length
          ? copy.recoveryTitle
          : challenge
            ? challenge.enrollment
              ? copy.setup
              : copy.secondFactor
            : copy.title}
      </h1>
      {expired && <p role="status">{copy.expired}</p>}
      {recoveryCodes.length ? (
        <>
          <p>{copy.recoveryHint}</p>
          <ul>
            {recoveryCodes.map((code) => (
              <li key={code}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <Link className={styles.button} href="/admin">
            {copy.continue}
          </Link>
        </>
      ) : (
        <>
          {challenge?.enrollment && (
            <>
              <p>{copy.setupHint}</p>
              {challenge.uri && (
                <a className={styles.button} href={challenge.uri}>
                  {copy.openAuthenticator}
                </a>
              )}
              <p>{copy.secret}</p>
              <code className={styles.secret}>{challenge.secret}</code>
            </>
          )}
          <form method="post" onSubmit={(event) => void submit(event)}>
            {challenge ? (
              <label>
                {copy.code}
                <input
                  name="code"
                  autoComplete="one-time-code"
                  minLength={6}
                  maxLength={20}
                  required
                />
              </label>
            ) : (
              <>
                <label>
                  {copy.email}
                  <input name="email" type="email" autoComplete="username" required />
                </label>
                <label>
                  {copy.password}
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                </label>
              </>
            )}
            <button className={styles.button} disabled={pending} type="submit">
              {pending ? copy.pending : challenge ? copy.verify : copy.login}
            </button>
            {error && <p role="alert">{copy.error}</p>}
          </form>
          {challenge && <Link href="/admin/login">{copy.back}</Link>}
        </>
      )}
    </main>
  );
}
