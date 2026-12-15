'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';

import { Checkbox, Input } from '@/components/ui/overlays';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';
import { validateCredentials } from '@/modules/auth/credential-validation';
import { postLoginDestination } from '@/modules/auth/post-return';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';
import { fieldError, useInvalidFieldFocus } from './field-errors';
import { RegistrationForm } from './registration-form';
import { TelegramLogin } from './telegram';

import type { RegistrationTerms } from './registration-form';
import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { FormEvent } from 'react';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

const subscribe = () => () => undefined;

function authHeading(t: NamespacedTranslator<'auth'>, mode: Exclude<AuthMode, 'register'>) {
  switch (mode) {
    case 'login':
      return t('loginTitle');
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
  registrationTerms,
}: {
  locale: Locale;
  mode: AuthMode;
  token?: string;
  challenge?: string;
  error?: string;
  registrationTerms?: RegistrationTerms;
}) {
  const t = useTranslations('auth');
  const focusInvalidField = useInvalidFieldFocus();
  // A native POST before hydration would reload the page and discard the form.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [errors, setErrors] = useState<ReturnType<typeof validateCredentials>>({});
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
  const credentials = mode === 'login';
  const hasEmail = credentials || mode === 'forgot';
  const hasPassword = credentials || mode === 'reset';
  const submitLabel =
    mode === 'login'
      ? t('signIn')
      : mode === 'forgot'
        ? t('sendReset')
        : mode === 'reset'
          ? t('savePassword')
          : t('verifyEmail');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || mode === 'register') return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const next = validateCredentials(mode, email, password);
    setErrors(next);
    if (next.email || next.password) {
      focusInvalidField(event.currentTarget);
      return;
    }
    mutation.mutate({
      ...(hasEmail ? { email } : {}),
      ...(hasPassword ? { password } : {}),
      ...(mode === 'login' ? { remember: form.get('remember') === 'on' } : {}),
      ...(token ? { token } : {}),
    });
  }
  return (
    <>
      {mode === 'register' ? (
        <RegistrationForm locale={locale} terms={registrationTerms} ready={ready} />
      ) : (
        <>
          <h1>{authHeading(t, mode)}</h1>
          {mutation.isIdle && error && <RequestFeedback error={new AccountRequestError(error)} />}
          {!credentials && (
            <p>
              {mode === 'forgot'
                ? t('forgotIntro')
                : mode === 'reset'
                  ? t('resetIntro')
                  : t('verifyIntro')}
            </p>
          )}
          {mutation.isSuccess && !mutation.data.next ? (
            <p className={styles.feedback} role="status">
              {t('checkInbox')}
            </p>
          ) : (
            <form
              method="post"
              noValidate
              onInput={(event) => {
                if (mutation.isError) mutation.reset();
                const target = event.target;
                if (!(target instanceof HTMLInputElement)) return;
                const name = target.name;
                if ((name === 'email' || name === 'password') && errors[name]) {
                  const form = new FormData(event.currentTarget);
                  setErrors(
                    validateCredentials(
                      mode,
                      String(form.get('email') ?? '').trim(),
                      String(form.get('password') ?? ''),
                    ),
                  );
                }
              }}
              className={styles.form}
              onSubmit={submit}
              aria-busy={mutation.isPending}
            >
              {hasEmail && (
                <Input
                  label={t('email')}
                  labelAsPlaceholder={credentials}
                  name="email"
                  error={fieldError(t, errors.email)}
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
                  error={fieldError(t, errors.password)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={128}
                  hint={mode === 'login' ? undefined : t('passwordHint')}
                />
              )}
              {credentials && (
                <div className={styles.loginOptions}>
                  <Checkbox name="remember" label={t('remember')} />
                  <NextLink className={styles.recovery} href={`/${locale}/auth/forgot`}>
                    {t('forgotPassword')}
                  </NextLink>
                </div>
              )}
              {mode === 'verify' && !token && (
                <p className={styles.feedback} role="status">
                  {t('checkInbox')}
                </p>
              )}
              <RequestFeedback error={mutation.error} />
              <PillButton
                type="submit"
                disabled={
                  !ready ||
                  mutation.isPending ||
                  ((mode === 'verify' || mode === 'reset') && !token)
                }
              >
                {mutation.isPending ? t('pending') : submitLabel}
              </PillButton>
            </form>
          )}
        </>
      )}
      <nav className={styles.actions} aria-label={t('authNavigation')}>
        {credentials ? (
          <PillButton variant="outline" href={`/${locale}/auth/register`}>
            {t('register')}
          </PillButton>
        ) : (
          <NextLink className={styles.link} href={`/${locale}/auth/login`}>
            {t('backToLogin')}
          </NextLink>
        )}
      </nav>
      {credentials && <TelegramLogin locale={locale} initialChallenge={challenge} />}
    </>
  );
}
