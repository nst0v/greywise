'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import {
  registrationServerError,
  validateRegistration,
  validateRegistrationCode,
  type RegistrationErrors,
} from '@/modules/auth/registration-validation';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';
import { fieldError, useInvalidFieldFocus } from './field-errors';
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

export function RegistrationForm({
  locale,
  terms,
  ready,
}: {
  locale: Locale;
  terms?: RegistrationTerms;
  ready: boolean;
}) {
  const t = useTranslations('auth');
  const formRef = useRef<HTMLFormElement>(null);
  const focusInvalidField = useInvalidFieldFocus();
  const [errors, setErrors] = useState<RegistrationErrors>({});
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
    onError: (error) => {
      const fields = error instanceof AccountRequestError && registrationServerError(error.code);
      if (!fields) return;
      if (!fields.code) setDelivery(undefined);
      setErrors(fields);
      focusInvalidField(formRef.current);
    },
    onSuccess: (result, submission) => {
      setErrors({});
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

  function checkTextField(target: EventTarget, blur: boolean) {
    if (!terms || !formRef.current || !(target instanceof HTMLInputElement) || mutation.isPending)
      return;
    const { name, value } = target;
    if (
      name !== 'email' &&
      name !== 'nickname' &&
      name !== 'password' &&
      name !== 'passwordConfirm' &&
      name !== 'instagram' &&
      name !== 'code'
    )
      return;
    if (blur && (!value || errors[name])) return;
    if (!blur && !errors[name] && name !== 'password') return;
    if (name === 'code') {
      setErrors(validateRegistrationCode(value));
      return;
    }
    const details = registrationData(new FormData(formRef.current), terms);
    const next = validateRegistration(details);
    setErrors((previous) => ({
      ...previous,
      ...(blur || previous[name] ? { [name]: next[name] } : {}),
      ...(name === 'password' && details.passwordConfirm
        ? { passwordConfirm: next.passwordConfirm }
        : {}),
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!terms || mutation.isPending || changedTerms || registered) return;
    const form = new FormData(event.currentTarget);
    const submission: Submission = delivery
      ? {
          action: 'confirm-registration',
          details: delivery.details,
          code: String(form.get('code') ?? ''),
        }
      : { action: 'register', details: registrationData(form, terms) };
    const next =
      submission.action === 'register'
        ? validateRegistration(submission.details)
        : validateRegistrationCode(submission.code);
    setErrors(next);
    if (Object.keys(next).length) {
      focusInvalidField(formRef.current);
      return;
    }
    mutation.mutate(submission);
  }

  function resend() {
    if (delivery && !mutation.isPending)
      mutation.mutate({ action: 'register', details: delivery.details });
  }

  function edit() {
    setDelivery(undefined);
    setErrors({});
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
          ref={formRef}
          noValidate
          method="post"
          onBlurCapture={(event) => {
            if (!(
              event.relatedTarget instanceof HTMLButtonElement &&
              event.relatedTarget.type === 'submit'
            ))
              checkTextField(event.target, true);
          }}
          onInput={(event) => checkTextField(event.target, false)}
          className={styles.registration}
          onSubmit={submit}
          aria-busy={mutation.isPending}
        >
          {/* Keep the original controls mounted for edits without persisting passwords. */}
          <fieldset
            className={styles.details}
            hidden={Boolean(delivery)}
            disabled={Boolean(delivery) || mutation.isPending}
          >
            <RegistrationFields
              terms={terms}
              emailRef={email}
              locale={locale}
              errors={errors}
              onBirthDate={(birthDate) => {
                if (!formRef.current || (!birthDate && !errors.birthDate)) return;
                const details = registrationData(new FormData(formRef.current), terms);
                const next = validateRegistration({ ...details, birthDate });
                setErrors((previous) => ({ ...previous, birthDate: next.birthDate }));
              }}
              onConsent={(name, checked) => {
                if (!formRef.current) return;
                const details = registrationData(new FormData(formRef.current), terms);
                const next = validateRegistration({ ...details, [name]: checked });
                setErrors((previous) => ({ ...previous, [name]: next[name] }));
              }}
            />
          </fieldset>
          {delivery && !registered && !changedTerms && (
            <RegistrationCode
              key={delivery.attempt}
              error={fieldError(t, errors.code)}
              email={delivery.details.email}
              resent={delivery.attempt > 1}
              pending={mutation.isPending}
              resend={resend}
            />
          )}
          {(!failure || !registrationServerError(failure)) && (
            <RequestFeedback error={mutation.error} />
          )}
          {changedTerms ? (
            <PillButton onClick={() => window.location.reload()}>{t('refreshTerms')}</PillButton>
          ) : (
            !delivery && (
              <PillButton type="submit" disabled={!ready || mutation.isPending}>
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
