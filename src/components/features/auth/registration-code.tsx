'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import styles from './auth.module.css';

export function RegistrationCode({
  email,
  resent,
  pending,
  error,
  resend,
}: {
  email: string;
  resent: boolean;
  pending: boolean;
  error?: string;
  resend: () => void;
}) {
  const t = useTranslations('auth');
  const field = useRef<HTMLInputElement>(null);
  const [canResend, setCanResend] = useState(false);
  useEffect(() => {
    field.current?.focus();
    const timer = window.setTimeout(() => setCanResend(true), 60_000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <p role="status" className={styles.delivery}>
        {resent ? t('codeResent', { email }) : t('codeSent', { email })}
      </p>
      <Input
        ref={field}
        className={styles.code}
        name="code"
        label={t('registrationCode')}
        hint={t('codeHint')}
        error={error}
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        minLength={6}
        maxLength={6}
        required
        readOnly={pending}
      />
      <PillButton type="submit" disabled={pending}>
        {pending ? t('pending') : t('verifyEmail')}
      </PillButton>
      <PillButton variant="outline" disabled={!canResend || pending} onClick={resend}>
        {canResend ? t('resendCode') : t('resendDelay')}
      </PillButton>
    </>
  );
}
