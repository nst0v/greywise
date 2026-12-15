'use client';

import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { AccountRequestError } from './api';
import styles from './auth.module.css';

export function RequestFeedback({ error, success }: { error?: Error | null; success?: boolean }) {
  const t = useTranslations('auth');
  let text = t('errors.unavailable');
  if (error instanceof AccountRequestError) {
    switch (error.code) {
      case 'unsafe_profile':
        text = t('errors.unsafeProfile');
        break;
      case 'validation':
      case 'invalid_input':
        text = t('errors.validation');
        break;
      case 'credentials':
        text = t('errors.credentials');
        break;
      case 'invalidCode':
        text = t('errors.invalidCode');
        break;
      case 'alreadyRegistered':
        text = t('errors.alreadyRegistered');
        break;
      case 'unverified':
        text = t('errors.unverified');
        break;
      case 'breachedPassword':
        text = t('errors.breachedPassword');
        break;
      case 'rateLimit':
      case 'rate_limit':
        text = t('errors.rateLimit');
        break;
      case 'invalidTelegram':
        text = t('errors.invalidTelegram');
        break;
      case 'providerConflict':
        text = t('errors.providerConflict');
        break;
      case 'lastLoginMethod':
      case 'last_login_method':
        text = t('errors.lastLoginMethod');
        break;
      case 'expired':
        text = t('errors.expired');
        break;
      case 'unauthorized':
        text = t('unauthorized');
        break;
      case 'forbidden':
        text = t('errors.forbidden');
        break;
      case 'invalidNickname':
        text = t('errors.invalidNickname');
        break;
      case 'invalidTelegramHandle':
        text = t('errors.invalidTelegramHandle');
        break;
      case 'invalidInstagram':
        text = t('errors.invalidInstagram');
        break;
      case 'passwordMismatch':
        text = t('errors.passwordMismatch');
        break;
      case 'invalidBirthDate':
        text = t('errors.invalidBirthDate');
        break;
      case 'tooYoung':
        text = t('errors.tooYoung');
        break;
      case 'nicknameTaken':
      case 'nickname_taken':
        text = t('errors.nicknameTaken');
        break;
      case 'rulesRequired':
        text = t('errors.rulesRequired');
        break;
      case 'consent_required':
        text = t('errors.consentRequired');
        break;
      case 'not_found':
        text = t('errors.notFound');
        break;
      case 'invalid_avatar':
        text = t('errors.invalidAvatar');
        break;
      case 'verified_email_required':
        text = t('errors.verifiedEmailRequired');
        break;
    }
  }
  if (error)
    return (
      <p className={styles.feedback} role="alert">
        <CircleAlert aria-hidden size={18} />
        {text}
      </p>
    );
  if (success)
    return (
      <p className={styles.feedback} role="status">
        {t('saved')}
      </p>
    );
  return null;
}
