import { ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Checkbox, Input, Select } from '@/components/ui/overlays';

import styles from './auth.module.css';

import type { RegistrationTerms } from './registration-form';
import type { Ref } from 'react';

export function RegistrationFields({
  terms,
  emailRef,
}: {
  terms: RegistrationTerms;
  emailRef: Ref<HTMLInputElement>;
}) {
  const t = useTranslations('auth');
  const defaultGender = 'unspecified';
  const options = [
    { value: defaultGender, label: t('genderUnspecified') },
    { value: 'male', label: t('genderMale') },
    { value: 'female', label: t('genderFemale') },
  ];
  return (
    <>
      <Input
        ref={emailRef}
        label={t('email')}
        name="email"
        autoComplete="email"
        inputMode="email"
        type="email"
        required
        maxLength={254}
        autoCapitalize="none"
      />
      <div className={styles.pair}>
        <Input
          label={t('registerNickname')}
          name="nickname"
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={24}
          aria-describedby="registration-nickname-hint"
        />
        <Input label={t('birthDate')} name="birthDate" type="date" autoComplete="bday" required />
        <p id="registration-nickname-hint" className={styles.hint}>
          {t('nicknameHint')}
        </p>
      </div>
      <div className={styles.pair}>
        <Input
          label={t('password')}
          name="password"
          autoComplete="new-password"
          type="password"
          required
          minLength={10}
          maxLength={128}
          aria-describedby="registration-password-hint"
        />
        <Input
          label={t('passwordConfirm')}
          name="passwordConfirm"
          autoComplete="new-password"
          type="password"
          required
          maxLength={128}
          aria-describedby="registration-password-hint"
        />
        <p id="registration-password-hint" className={styles.hint}>
          {t('passwordHint')}
        </p>
      </div>
      <fieldset className={styles.optional}>
        <legend>{t('optionalFields')}</legend>
        <div className={styles.pair}>
          <Input
            label={t('instagram')}
            name="instagram"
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
        <div className={styles.consent}>
          <Checkbox name="consentPd" required label={t('consentPd')} />
          <a
            href={terms.personalData}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('readPrivacy')}
            title={t('readPrivacy')}
          >
            <ArrowUpRight aria-hidden="true" size={20} />
          </a>
        </div>
        <div className={styles.consent}>
          <Checkbox name="consentRules" required label={t('consentRules')} />
          <a
            href={terms.rules}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('readRules')}
            title={t('readRules')}
          >
            <ArrowUpRight aria-hidden="true" size={20} />
          </a>
        </div>
      </div>
    </>
  );
}
