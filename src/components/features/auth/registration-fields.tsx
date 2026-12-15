import { ArrowUpRight, CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { Checkbox, Input, Select } from '@/components/ui/overlays';

import styles from './auth.module.css';
import { fieldError } from './field-errors';
import { RegistrationBirthday } from './registration-birthday';

import type { RegistrationTerms } from './registration-form';
import type { Locale } from '@/i18n/config';
import type { RegistrationErrors } from '@/modules/auth/registration-validation';
import type { Ref } from 'react';

export function RegistrationFields({
  terms,
  emailRef,
  locale,
  errors,
  onBirthDate,
  onConsent,
}: {
  terms: RegistrationTerms;
  emailRef: Ref<HTMLInputElement>;
  locale: Locale;
  errors: RegistrationErrors;
  onBirthDate: (date: string) => void;
  onConsent: (name: 'consentPd' | 'consentRules', checked: boolean) => void;
}) {
  const t = useTranslations('auth');
  const consentId = useId();
  const defaultGender = 'unspecified';
  const options = [
    { value: defaultGender, label: t('genderUnspecified') },
    { value: 'male', label: t('genderMale') },
    { value: 'female', label: t('genderFemale') },
  ];
  const consents = [
    { name: 'consentPd', label: t('consentPd'), link: terms.personalData, read: t('readPrivacy') },
    { name: 'consentRules', label: t('consentRules'), link: terms.rules, read: t('readRules') },
  ] as const;
  return (
    <>
      <div className={styles.identity}>
        <Input
          ref={emailRef}
          label={t('email')}
          name="email"
          error={fieldError(t, errors.email)}
          autoComplete="email"
          inputMode="email"
          type="email"
          required
          maxLength={254}
          autoCapitalize="none"
        />
        <Input
          label={t('registerNickname')}
          name="nickname"
          error={fieldError(t, errors.nickname)}
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={24}
        />
      </div>
      <RegistrationBirthday
        locale={locale}
        error={fieldError(t, errors.birthDate)}
        onChange={onBirthDate}
      />
      <div className={styles.pair}>
        <Input
          label={t('password')}
          name="password"
          error={fieldError(t, errors.password)}
          autoComplete="new-password"
          type="password"
          required
          minLength={10}
          maxLength={128}
        />
        <Input
          label={t('passwordConfirm')}
          name="passwordConfirm"
          error={fieldError(t, errors.passwordConfirm)}
          autoComplete="new-password"
          type="password"
          required
          maxLength={128}
        />
      </div>
      <fieldset className={styles.optional}>
        <legend>{t('optionalFields')}</legend>
        <div className={styles.pair}>
          <Input
            label={t('instagram')}
            name="instagram"
            error={fieldError(t, errors.instagram)}
            placeholder={t('instagramHint')}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={31}
          />
          <Select label={t('gender')} name="gender" defaultValue={defaultGender} items={options} />
        </div>
      </fieldset>
      <div
        className={styles.consents}
        key={JSON.stringify([terms.consentPdVersion, terms.consentRulesVersion])}
      >
        {consents.map(({ name, label, link, read }) => {
          const message = fieldError(t, errors[name]);
          const errorId = consentId + name;
          return (
            <div className={styles.consent} key={name}>
              <Checkbox
                name={name}
                required
                label={label}
                aria-invalid={Boolean(message)}
                aria-describedby={message ? errorId : undefined}
                onCheckedChange={(checked) => onConsent(name, checked === true)}
              />
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={read}
                title={read}
              >
                <ArrowUpRight aria-hidden="true" size={20} />
              </a>
              {message && (
                <span id={errorId} className="brand-field__hint" role="alert">
                  <CircleAlert aria-hidden size={15} />
                  {message}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
