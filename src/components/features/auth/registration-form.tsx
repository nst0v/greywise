'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { portal } from '@/config/portal';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';
import { RegistrationCode } from './registration-code';
import { RegistrationFields } from './registration-fields';

import type { Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export type RegistrationTerms = {
  personalData: string;
  rules: string;
  consentPdVersion: string;
  consentRulesVersion: string;
};

function registrationData(form: FormData, terms: RegistrationTerms) {
  const value = (name: string) => String(form.get(name) ?? '');
  const instagram = value('instagram').trim();
  return {
    email: value('email').trim(),
    nickname: value('nickname').trim(),
    birthDate: value('birthDate'),
    password: value('password'),
    passwordConfirm: value('passwordConfirm'),
    gender: value('gender') || 'unspecified',
    ...(instagram ? { instagram } : {}),
    consentPd: form.get('consentPd') === 'on',
    consentRules: form.get('consentRules') === 'on',
    consentPdVersion: terms.consentPdVersion,
    consentRulesVersion: terms.consentRulesVersion,
  };
}

type Details = ReturnType<typeof registrationData>;
type Submission =
  | { action: 'register'; details: Details }
  | { action: 'confirm-registration'; details: Details; code: string };

export function RegistrationForm({ locale, terms }: { locale: Locale; terms?: RegistrationTerms }) {
  const t = useTranslations('auth');
  const email = useRef<HTMLInputElement>(null);
  const [delivery, setDelivery] = useState<{ details: Details; attempt: number }>();
  const mutation = useMutation({
    gcTime: 0,
    mutationFn: (submission: Submission) =>
      accountRequest(`/api/auth/${submission.action}`, {
        locale,
        ...submission.details,
        ...(submission.action === 'confirm-registration' ? { code: submission.code } : {}),
      }),
    onSuccess: (result, submission) => {
      if (submission.action === 'register') {
        setDelivery((previous) => ({
          details: submission.details,
          attempt: (previous?.attempt ?? 0) + 1,
        }));
      } else if (result.next) window.location.assign(result.next);
    },
  });
  const failure = mutation.error instanceof AccountRequestError ? mutation.error.code : undefined;
  const changedTerms = failure === 'rulesRequired';
  const registered = failure === 'alreadyRegistered';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!terms || mutation.isPending || changedTerms || registered) return;
    const form = new FormData(event.currentTarget);
    if (delivery) {
      mutation.mutate({
        action: 'confirm-registration',
        details: delivery.details,
        code: String(form.get('code') ?? ''),
      });
    } else mutation.mutate({ action: 'register', details: registrationData(form, terms) });
  }

  function resend() {
    if (delivery && !mutation.isPending)
      mutation.mutate({ action: 'register', details: delivery.details });
  }

  function edit() {
    setDelivery(undefined);
    mutation.reset();
    requestAnimationFrame(() => email.current?.focus());
  }

  return (
    <>
      <h1 className={styles.registrationTitle}>
        {delivery ? t('verifyTitle') : t('registerTitle')}
      </h1>
      {!terms ? (
        <p role="status">{t('registrationUnavailable')}</p>
      ) : (
        <form
          method="post"
          className={styles.registration}
          onSubmit={submit}
          aria-busy={mutation.isPending}
        >
          {!delivery && <p>{t('registerIntro', { age: portal.minAge })}</p>}
          {/* Keep the original controls mounted for edits without persisting passwords. */}
          <fieldset
            className={styles.details}
            hidden={Boolean(delivery)}
            disabled={Boolean(delivery) || mutation.isPending}
          >
            <RegistrationFields terms={terms} emailRef={email} />
          </fieldset>
          {delivery && !registered && !changedTerms && (
            <RegistrationCode
              key={delivery.attempt}
              email={delivery.details.email}
              resent={delivery.attempt > 1}
              pending={mutation.isPending}
              resend={resend}
            />
          )}
          <RequestFeedback error={mutation.error} />
          {changedTerms ? (
            <PillButton onClick={() => window.location.reload()}>{t('refreshTerms')}</PillButton>
          ) : (
            !delivery && (
              <PillButton type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? t('pending') : t('sendCode')}
              </PillButton>
            )
          )}
          {delivery && !changedTerms && (
            <button
              type="button"
              className={styles.link}
              onClick={edit}
              disabled={mutation.isPending}
            >
              {t('editEmail')}
            </button>
          )}
        </form>
      )}
    </>
  );
}
