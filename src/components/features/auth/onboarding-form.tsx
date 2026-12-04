'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { Checkbox } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';
import { localeConfig } from '@/i18n/config';
import { browserVisitState } from '@/modules/presentation/visits';

import { accountRequest } from './api';
import styles from './auth.module.css';
import { AvatarEditor } from './avatar-editor';
import { RequestFeedback } from './feedback';
import { Interests } from './interests';
import { NicknameField } from './nickname-field';
import { LocalePreferences } from './preferences';

import type { Currency, Locale } from '@/i18n/config';
import type { FormEvent } from 'react';

export function OnboardingForm({
  locale,
  minAge,
  adultAge,
  versions,
}: {
  locale: Locale;
  minAge: number;
  adultAge: number;
  versions: { personalData: string; rules: string };
}) {
  const t = useTranslations('auth');
  const [step, setStep] = useState(1);
  const [nickname, setNickname] = useState('');
  const [nicknameValid, setNicknameValid] = useState(true);
  const [language, setLanguage] = useState(locale);
  const [currency, setCurrency] = useState<Currency>(localeConfig[locale].currency);
  const [interests, setInterests] = useState<string[]>(() => browserVisitState().interests);
  const heading = useRef<HTMLHeadingElement>(null);
  const mutation = useMutation({
    mutationFn: (consents: Record<string, unknown>) =>
      accountRequest('/api/account/onboarding', {
        ...consents,
        ...(nickname ? { nickname } : {}),
        locale: language,
        currency,
        interests,
        consentPdVersion: versions.personalData,
        consentRulesVersion: versions.rules,
      }),
    onSuccess: (result) => window.location.assign(result.next ?? `/${language}`),
  });
  function move(next: number) {
    setStep(next);
    queueMicrotask(() => heading.current?.focus());
  }
  function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      consentPd: form.get('consentPd') === 'on',
      consentRules: form.get('consentRules') === 'on',
      ageConfirmed: form.get('ageConfirmed') === 'on',
      adultConfirmed: form.get('adultConfirmed') === 'on',
    });
  }
  return (
    <>
      <p className={styles.hint} role="status">
        {t('step', { current: step, total: 3 })}
      </p>
      <h1 ref={heading} tabIndex={-1}>
        {t('onboardingTitle')}
      </h1>
      {step === 1 && (
        <div className={styles.form}>
          <NicknameField
            value={nickname}
            onChange={setNickname}
            onValidityChange={setNicknameValid}
          />
          <AvatarEditor locale={locale} />
          <div className={styles.actions}>
            <PillButton disabled={!nicknameValid} onClick={() => move(2)}>
              {t('next')}
            </PillButton>
            <PillButton
              variant="outline"
              onClick={() => {
                setNickname('');
                move(2);
              }}
            >
              {t('skip')}
            </PillButton>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className={styles.form}>
          <LocalePreferences
            locale={language}
            currency={currency}
            onLocale={setLanguage}
            onCurrency={setCurrency}
          />
          <div className={styles.actions}>
            <PillButton onClick={() => move(3)}>{t('next')}</PillButton>
            <PillButton
              variant="outline"
              onClick={() => {
                setLanguage(locale);
                setCurrency(localeConfig[locale].currency);
                move(3);
              }}
            >
              {t('skip')}
            </PillButton>
            <PillButton variant="outline" onClick={() => move(1)}>
              {t('back')}
            </PillButton>
          </div>
        </div>
      )}
      {step === 3 && (
        <form className={styles.form} onSubmit={finish} aria-busy={mutation.isPending}>
          <Interests value={interests} onChange={setInterests} />
          <p className={styles.hint}>{t('interestsHint')}</p>
          <fieldset className={styles.section}>
            <legend>{t('consentsTitle')}</legend>
            <Checkbox name="consentPd" required label={t('consentPd')} />
            <a
              className={styles.link}
              href={`/${locale}/legal/privacy`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('readPrivacy')}
            </a>
            <Checkbox name="consentRules" required label={t('consentRules')} />
            <a
              className={styles.link}
              href={`/${locale}/rules`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('readRules')}
            </a>
            <Checkbox name="ageConfirmed" required label={t('ageConsent', { age: minAge })} />
            <Checkbox name="adultConfirmed" label={t('adultConsent', { age: adultAge })} />
            <p className={styles.hint}>{t('legalReview')}</p>
          </fieldset>
          <RequestFeedback error={mutation.error} />
          <div className={styles.actions}>
            <PillButton type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? t('pending') : t('finish')}
            </PillButton>
            <PillButton variant="outline" onClick={() => move(2)}>
              {t('back')}
            </PillButton>
          </div>
        </form>
      )}
    </>
  );
}
