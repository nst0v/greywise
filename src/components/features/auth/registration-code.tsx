'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';

import type { Locale } from '@/i18n/config';

export function RegistrationCode({
  locale,
  email,
  password,
  onEdit,
}: {
  locale: Locale;
  email: string;
  password: string;
  onEdit: () => void;
}) {
  const t = useTranslations('auth');
  const field = useRef<HTMLInputElement>(null);
  const [delivery, setDelivery] = useState(1);
  const [canResend, setCanResend] = useState(false);
  useEffect(() => {
    field.current?.focus();
    const timer = window.setTimeout(() => setCanResend(true), 60_000);
    return () => window.clearTimeout(timer);
  }, [delivery]);

  const mutation = useMutation({
    gcTime: 0,
    mutationFn: (action: 'register' | 'confirm-registration') =>
      accountRequest(`/api/auth/${action}`, {
        locale,
        email,
        password,
        ...(action === 'confirm-registration' ? { code: field.current?.value } : {}),
      }),
    onSuccess: (result, action) => {
      if (action === 'register') {
        setCanResend(false);
        setDelivery((previous) => previous + 1);
      } else if (result.next) window.location.assign(result.next);
    },
  });
  const resend = () => mutation.mutate('register');
  const registered =
    mutation.error instanceof AccountRequestError && mutation.error.code === 'alreadyRegistered';

  return (
    <form
      method="post"
      className={styles.form}
      aria-busy={mutation.isPending}
      onSubmit={(event) => {
        event.preventDefault();
        if (!mutation.isPending && !registered) mutation.mutate('confirm-registration');
      }}
    >
      {!registered && (
        <>
          <p role="status" className={styles.delivery}>
            {delivery === 1 ? t('codeSent', { email }) : t('codeResent', { email })}
          </p>
          <Input
            key={delivery}
            ref={field}
            name="code"
            label={t('registrationCode')}
            hint={t('codeHint')}
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            required
            readOnly={mutation.isPending}
          />
        </>
      )}
      <RequestFeedback error={mutation.error} />
      {!registered && (
        <>
          <PillButton type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t('pending') : t('verifyEmail')}
          </PillButton>
          <PillButton
            variant="outline"
            disabled={!canResend || mutation.isPending}
            onClick={resend}
          >
            {canResend ? t('resendCode') : t('resendDelay')}
          </PillButton>
        </>
      )}
      <button type="button" className={styles.link} onClick={onEdit} disabled={mutation.isPending}>
        {t('editEmail')}
      </button>
    </form>
  );
}
