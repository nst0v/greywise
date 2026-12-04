'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useLayoutEffect, useState, useTransition, type MouseEvent } from 'react';

import { localeConfig, locales, type Locale } from '@/i18n/config';
import { ownLanguageLabels } from '@/i18n/messages';
import { getPathname, Link, usePathname, useRouter } from '@/i18n/navigation';
import { localeDestination, parseScrollRestoration } from '@/modules/i18n/locale-navigation';
import { setLocalePreference } from '@/modules/identity/locale-actions';

import { useLocaleAlternates } from './LocaleAlternatesProvider';

const restorationKey = 'greywiese:locale-navigation';

function readRestoration() {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(restorationKey) ?? 'null');
    return parseScrollRestoration(value);
  } catch {
    return null;
  }
}

export function LocaleSwitcher({
  variant = 'pill',
  label,
}: {
  variant?: 'pill' | 'text';
  label?: string;
}) {
  const locale = useLocale();
  const t = useTranslations('localeSwitcher');
  const pathname = usePathname();
  const router = useRouter();
  const alternates = useLocaleAlternates();
  const [suffix, setSuffix] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [pending, startTransition] = useTransition();

  useLayoutEffect(() => {
    setSuffix(window.location.search + window.location.hash);
    const restoration = readRestoration();
    if (
      restoration?.path ===
      window.location.pathname + window.location.search + window.location.hash
    ) {
      window.scrollTo(restoration.x, restoration.y);
      queueMicrotask(() => {
        try {
          sessionStorage.removeItem(restorationKey);
        } catch {
          // Storage can become unavailable after reading it.
        }
      });
      setAnnouncement(t('changed', { language: localeConfig[locale].name }));
    }
  }, [locale, pathname, t]);

  function switchLocale(event: MouseEvent<HTMLAnchorElement>, targetLocale: Locale) {
    if (event.button > 1) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      if (targetLocale !== locale && !pending) {
        startTransition(async () => {
          try {
            const result = await setLocalePreference(targetLocale);
            if (!result.ok) setAnnouncement(t('failed'));
          } catch {
            setAnnouncement(t('failed'));
          }
        });
      }
      return;
    }
    event.preventDefault();
    if (targetLocale === locale || pending) return;

    const target = localeDestination({
      pathname,
      alternates,
      locale: targetLocale,
      search: window.location.search,
      hash: window.location.hash,
    });
    const queryAndHash = window.location.search + window.location.hash;
    const scrollPosition = { x: window.scrollX, y: window.scrollY };
    startTransition(async () => {
      try {
        const result = await setLocalePreference(targetLocale);
        if (!result.ok) {
          setAnnouncement(t('failed'));
          return;
        }
        try {
          sessionStorage.setItem(
            restorationKey,
            JSON.stringify({
              path: getPathname({ locale: targetLocale, href: target.path }) + queryAndHash,
              ...scrollPosition,
            }),
          );
        } catch {
          // Navigation still works when browser storage is unavailable.
        }
        router.replace(target.href, { locale: targetLocale, scroll: false });
      } catch {
        setAnnouncement(t('failed'));
      }
    });
  }

  return (
    <>
      <nav
        aria-label={label ?? t('label')}
        className={`locale-switcher locale-switcher--${variant}`}
      >
        {locales.map((targetLocale) => (
          <Link
            aria-current={locale === targetLocale ? 'page' : undefined}
            aria-disabled={pending || undefined}
            aria-label={ownLanguageLabels[targetLocale].label}
            className="locale-switcher__segment"
            href={localeDestination({ pathname, alternates, locale: targetLocale }).path + suffix}
            hrefLang={localeConfig[targetLocale].hreflang}
            key={targetLocale}
            lang={targetLocale}
            locale={targetLocale}
            onAuxClick={(event) => switchLocale(event, targetLocale)}
            onClick={(event) => switchLocale(event, targetLocale)}
            scroll={false}
          >
            {variant === 'text'
              ? ownLanguageLabels[targetLocale].name
              : ownLanguageLabels[targetLocale].short}
          </Link>
        ))}
      </nav>
      <span aria-live="polite" className="sr-only" role="status">
        {announcement}
      </span>
    </>
  );
}
