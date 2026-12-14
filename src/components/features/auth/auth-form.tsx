'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Checkbox, Input } from '@/components/ui/overlays';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { postLoginDestination } from '@/modules/auth/post-return';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';
import { RegistrationCode } from './registration-code';
import { TelegramLogin } from './telegram';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { FormEvent } from 'react';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export function authHeading(t: NamespacedTranslator<'auth'>, mode: AuthMode) {
  switch (mode) {
    case 'login':
      return t('loginTitle');
    case 'register':
      return t('registerTitle');
    case 'forgot':
      return t('forgotTitle');
    case 'reset':
      return t('resetTitle');
    case 'verify':
      return t('verifyTitle');
  }
}

export function AuthForm({
  locale,
  mode,
  token,
  challenge,
  error,
}: {
  locale: Locale;
  mode: AuthMode;
  token?: string;
  challenge?: string;
  error?: string;
}) {
  const t = useTranslations('auth');
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: (data: { email?: string; password?: string; token?: string; remember?: boolean }) =>
      accountRequest(`/api/auth/${mode}`, { ...data, locale }),
    onSuccess: (result) => {
      if (result.next)
        window.location.assign(
          mode === 'login'
            ? postLoginDestination(result.next, locale, window.location.search)
            : result.next,
        );
    },
  });
  const credentials = mode === 'login' || mode === 'register';
  const hasEmail = credentials || mode === 'forgot';
  const hasPassword = credentials || mode === 'reset';
  const submitLabel =
    mode === 'login'
      ? t('signIn')
      : mode === 'register'
        ? t('sendCode')
        : mode === 'forgot'
          ? t('sendReset')
          : mode === 'reset'
            ? t('savePassword')
            : t('verifyEmail');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (mutation.isPending) return;
    mutation.mutate({
      ...(hasEmail ? { email: String(form.get('email') ?? '') } : {}),
      ...(hasPassword ? { password: String(form.get('password') ?? '') } : {}),
      ...(mode === 'login' ? { remember: form.get('remember') === 'on' } : {}),
      ...(token ? { token } : {}),
    });
  }
  const registration = mode === 'register' && mutation.isSuccess ? mutation.variables : undefined;
  return (
    <>
      <h1>{registration ? t('verifyTitle') : authHeading(t, mode)}</h1>
      {mutation.isIdle && error && <RequestFeedback error={new AccountRequestError(error)} />}
      {registration?.email && registration.password ? (
        <RegistrationCode
          locale={locale}
          email={registration.email}
          password={registration.password}
          onEdit={mutation.reset}
        />
      ) : (
        <>
          <p>
            {mode === 'register'
              ? t('registerIntro')
              : mode === 'forgot'
                ? t('forgotIntro')
                : mode === 'verify'
                  ? t('verifyIntro')
                  : mode === 'reset'
                    ? t('resetIntro')
                    : t('loginIntro')}
          </p>
          {mutation.isSuccess && !mutation.data.next ? (
            <p className={styles.feedback} role="status">
              {t('checkInbox')}
            </p>
          ) : (
            <form
              method="post"
              className={styles.form}
              onSubmit={submit}
              aria-busy={mutation.isPending}
            >
              {hasEmail && (
                <Input
                  label={t('email')}
                  labelAsPlaceholder={credentials}
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  type="email"
                  required
                  maxLength={254}
                  autoCapitalize="none"
                />
              )}
              {hasPassword && (
                <Input
                  label={t('password')}
                  labelAsPlaceholder={credentials}
                  name="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={128}
                  hint={mode === 'login' ? undefined : t('passwordHint')}
                />
              )}
              {mode === 'login' && <Checkbox name="remember" label={t('remember')} />}
              {mode === 'verify' && !token && (
                <p className={styles.feedback} role="status">
                  {t('checkInbox')}
                </p>
              )}
              <RequestFeedback error={mutation.error} />
              <PillButton
                type="submit"
                disabled={mutation.isPending || ((mode === 'verify' || mode === 'reset') && !token)}
              >
                {mutation.isPending ? t('pending') : submitLabel}
              </PillButton>
            </form>
          )}
        </>
      )}
      {mode === 'login' && <TelegramLogin locale={locale} initialChallenge={challenge} />}
      <nav className={styles.actions} aria-label={t('authNavigation')}>
        {mode !== 'login' && (
          <NextLink className={styles.link} href={`/${locale}/auth/login`}>
            {t('backToLogin')}
          </NextLink>
        )}
        {mode === 'login' && (
          <>
            <NextLink className={styles.link} href={`/${locale}/auth/register`}>
              {t('register')}
            </NextLink>
            <NextLink className={styles.link} href={`/${locale}/auth/forgot`}>
              {t('forgotPassword')}
            </NextLink>
          </>
        )}
      </nav>
    </>
  );
}
