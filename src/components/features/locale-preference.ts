'use client';

import { create } from 'zustand';

import { parseScrollRestoration } from '@/modules/i18n/locale-navigation';

import type { Locale } from '@/i18n/config';

const restorationKey = 'greywiese:locale-navigation';

export function rememberPosition(path: string) {
  try {
    sessionStorage.setItem(
      restorationKey,
      JSON.stringify({
        path: new URL(path, location.href).href.slice(location.origin.length),
        x: window.scrollX,
        y: window.scrollY,
      }),
    );
  } catch {
    // The router also preserves scroll when storage is disabled.
  }
}

export function takePosition() {
  try {
    const raw = sessionStorage.getItem(restorationKey);
    if (!raw) return null;
    sessionStorage.removeItem(restorationKey);
    const saved = parseScrollRestoration(JSON.parse(raw));
    if (saved?.path === location.pathname + location.search + location.hash) return saved;
  } catch {
    // Storage can become unavailable between visits.
  }
  return null;
}

type State = { failed: Locale | null };
export const useLanguageSave = create<State>(() => ({ failed: null }));

// Navigation need not wait for the cookie or the account update. Order writes so
// that fast switches cannot restore the first language after a subsequent choice.
let previous = Promise.resolve();
let selection = 0;
export function persistLanguage(locale: Locale) {
  const current = ++selection;
  useLanguageSave.setState({ failed: null });
  previous = previous.then(async () => {
    if (selection !== current) return;
    try {
      const response = await fetch('/api/locale', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ locale }),
        keepalive: true,
        signal: AbortSignal.timeout?.(8000),
      });
      if (response.ok) return;
    } catch {
      // Keep navigation working even in a browser that blocks preference writes.
    }
    if (selection === current) useLanguageSave.setState({ failed: locale });
  });
}
