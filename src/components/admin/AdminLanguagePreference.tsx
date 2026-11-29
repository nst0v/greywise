'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import { useEffect, useRef, useState } from 'react';

import { isLocale, localeConfig, locales } from '@/i18n/config';
import { setLocalePreference } from '@/modules/identity/locale-actions';

import type { User } from '@/payload-types';

export function AdminLanguagePreference() {
  const { user } = useAuth<User>();
  const { i18n, switchLanguage } = useTranslation();
  const initialized = useRef(false);
  const restoring = useRef(false);
  const previousLanguage = useRef(i18n.language);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!user || restoring.current) return;
    if (!initialized.current) {
      initialized.current = true;
      previousLanguage.current = user.locale;
      if (user.locale !== i18n.language && switchLanguage) {
        restoring.current = true;
        void switchLanguage(user.locale).finally(() => {
          restoring.current = false;
        });
      }
      return;
    }
    if (i18n.language !== previousLanguage.current && isLocale(i18n.language)) {
      previousLanguage.current = i18n.language;
      void setLocalePreference(i18n.language);
    }
  }, [i18n.language, switchLanguage, user]);
  async function changeLocale(value: string) {
    if (!isLocale(value)) return;
    setPending(true);
    const result = await setLocalePreference(value);
    if (result.ok && switchLanguage) {
      previousLanguage.current = value;
      await switchLanguage(value);
    }
    setPending(false);
  }
  return (
    <div className="nav-group">
      {locales.map((locale) => (
        <button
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
    </div>
  );
}
