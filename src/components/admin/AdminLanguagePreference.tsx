'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { getAdminMessages } from '@/i18n/admin';
import { defaultLocale, isLocale, localeConfig, locales } from '@/i18n/config';
import { setLocalePreference } from '@/modules/identity/locale-actions';

import type { User } from '@/payload-types';

export function AdminLanguagePreference() {
  const { user } = useAuth<User>();
  const { i18n, switchLanguage } = useTranslation();
  const initialized = useRef(false);
  const restoring = useRef(false);
  const previousLanguage = useRef(i18n.language);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<'rateLimit' | 'unavailable' | null>(null);
  const locale = isLocale(i18n.language) ? i18n.language : defaultLocale;
  const messages = getAdminMessages(locale);
  const t = createTranslator({ locale, messages });
  useEffect(() => {
    if (!user || restoring.current) return;
    if (!initialized.current) {
      initialized.current = true;
      previousLanguage.current = user.locale;
      if (user.locale !== i18n.language && switchLanguage) {
        restoring.current = true;
        void switchLanguage(user.locale)
          .catch(() => {
            setFailure('unavailable');
          })
          .finally(() => {
            restoring.current = false;
          });
      }
      return;
    }
    if (i18n.language !== previousLanguage.current && isLocale(i18n.language)) {
      previousLanguage.current = i18n.language;
      void setLocalePreference(i18n.language).then((result) => {
        if (!result.ok) setFailure(result.error === 'rateLimit' ? 'rateLimit' : 'unavailable');
      });
    }
  }, [i18n.language, switchLanguage, user]);
  async function changeLocale(value: string) {
    if (!isLocale(value)) return;
    setPending(true);
    setFailure(null);
    try {
      const result = await setLocalePreference(value);
      if (result.ok && switchLanguage) {
        previousLanguage.current = value;
        await switchLanguage(value);
      } else if (!result.ok) {
        setFailure(result.error === 'rateLimit' ? 'rateLimit' : 'unavailable');
      }
    } catch {
      setFailure('unavailable');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="nav-group greywiese-admin-languages">
      {locales.map((locale) => (
        <button
          className="greywiese-admin-button"
          aria-pressed={locale === i18n.language}
          disabled={pending}
          key={locale}
          lang={locale}
          onClick={() => void changeLocale(locale)}
          type="button"
        >
          {localeConfig[locale].name}
        </button>
      ))}
      <p aria-live="polite" role="status">
        {failure === 'rateLimit'
          ? t('errors.rateLimit')
          : failure === 'unavailable'
            ? t('errors.unavailable')
            : ''}
      </p>
    </div>
  );
}
