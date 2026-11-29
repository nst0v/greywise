'use client';

import { useAuth, useTranslation } from '@payloadcms/ui';
import { createTranslator } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { isLocale, localeConfig, locales } from '@/i18n/config';
import { setLocalePreference } from '@/modules/identity/locale-actions';

import ru from '../../../messages/ru/admin-lite.json';
import uk from '../../../messages/uk/admin-lite.json';

import type { User } from '@/payload-types';

export function AdminLanguagePreference() {
  const { user } = useAuth<User>();
  const { i18n, switchLanguage } = useTranslation();
  const initialized = useRef(false);
  const restoring = useRef(false);
  const previousLanguage = useRef(i18n.language);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<'rateLimit' | 'unavailable' | null>(null);
  const locale = i18n.language === 'uk' ? 'uk' : 'ru';
  const t = createTranslator({ locale, messages: locale === 'uk' ? uk : ru });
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
