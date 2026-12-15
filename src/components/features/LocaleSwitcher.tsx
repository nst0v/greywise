'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useLayoutEffect, useState, useTransition, type MouseEvent } from 'react';

import { localeConfig, locales, type Locale } from '@/i18n/config';
import { ownLanguageLabels } from '@/i18n/messages';
import { getPathname, usePathname } from '@/i18n/navigation';
import { localeDestination } from '@/modules/i18n/locale-navigation';

import {
  persistLanguage,
  rememberPosition,
  takePosition,
  useLanguageSave,
} from './locale-preference';
import { useLocaleAlternates } from './LocaleAlternatesProvider';

function LanguageStatus() {
  const locale = useLocale();
  const t = useTranslations('localeSwitcher');
  const failed = useLanguageSave((state) => state.failed);
  const [changed, setChanged] = useState(false);
  useLayoutEffect(() => {
    const saved = takePosition();
    if (!saved) return;
    setChanged(true);
    const restore = () => window.scrollTo({ left: saved.x, top: saved.y, behavior: 'instant' });
    restore();
    // A translated article may still be streaming below the header.
    if (window.scrollY >= saved.y - 1) return;
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timeout);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', stop);
    };
    const observer = new ResizeObserver(() => {
      restore();
      if (window.scrollY >= saved.y - 1) stop();
    });
    const timeout = window.setTimeout(stop, 1800);
    observer.observe(document.body);
    window.addEventListener('pointerdown', stop);
    window.addEventListener('keydown', stop);
    window.addEventListener('wheel', stop);
    return stop;
  }, [locale]);
  return (
    <span
      aria-live="polite"
      className={failed === locale ? 'locale-save-error' : 'sr-only'}
      role="status"
    >
      {failed === locale ? (
        <button type="button" onClick={() => persistLanguage(locale)}>
          {t('failed')}
        </button>
      ) : changed ? (
        t('changed', { language: localeConfig[locale].name })
      ) : null}
    </span>
  );
}

export function LocaleSwitcher({
  variant = 'pill',
  label,
  prefetchWhenVisible = false,
}: {
  variant?: 'pill' | 'text';
  label?: string;
  prefetchWhenVisible?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations('localeSwitcher');
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const alternates = useLocaleAlternates();
  const [suffix, setSuffix] = useState('');
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<Locale>(locale);

  useLayoutEffect(() => {
    const sync = () => setSuffix(window.location.search + window.location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [pathname, search]);

  function switchLocale(event: MouseEvent<HTMLAnchorElement>, targetLocale: Locale, path: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    if (pending || targetLocale === locale) return;
    const destination = path + window.location.search + window.location.hash;
    rememberPosition(destination);
    setTarget(targetLocale);
    persistLanguage(targetLocale);
    startTransition(() => router.replace(destination, { scroll: false }));
  }

  return (
    <>
      <nav
        aria-label={label ?? t('label')}
        aria-busy={pending || undefined}
        className={`locale-switcher locale-switcher--${variant}`}
      >
        {locales.map((targetLocale) => {
          const path = getPathname({
            locale: targetLocale,
            href: localeDestination({
              pathname,
              alternates,
              currentLocale: locale,
              locale: targetLocale,
            }).path,
          });
          const href = path + suffix;
          const preload = () => {
            if (targetLocale !== locale && !pending) router.prefetch(href);
          };
          return (
            <Link
              aria-current={(pending ? target : locale) === targetLocale ? 'page' : undefined}
              aria-disabled={pending || undefined}
              aria-label={ownLanguageLabels[targetLocale].label}
              className="locale-switcher__segment"
              href={href}
              hrefLang={localeConfig[targetLocale].hreflang}
              key={targetLocale}
              lang={targetLocale}
              prefetch={targetLocale !== locale && (prefetchWhenVisible || variant === 'text')}
              onFocus={preload}
              onPointerEnter={preload}
              onClick={(event) => switchLocale(event, targetLocale, path)}
              scroll={false}
            >
              {variant === 'text' ? (
                <span className="hover-underline">{ownLanguageLabels[targetLocale].name}</span>
              ) : (
                ownLanguageLabels[targetLocale].short
              )}
            </Link>
          );
        })}
      </nav>
      {variant === 'text' && <LanguageStatus />}
    </>
  );
}
