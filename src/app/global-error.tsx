'use client';

import { useSyncExternalStore } from 'react';

import { defaultLocale, isLocale, type Locale } from '@/i18n/config';

import ru from '../../messages/ru/common.json';
import uk from '../../messages/uk/common.json';
import '@/styles/globals.css';

const subscribe = () => () => undefined;
const serverLocale = () => defaultLocale;

function browserLocale(): Locale {
  const segment = window.location.pathname.split('/')[1];
  return segment && isLocale(segment) ? segment : defaultLocale;
}

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore(subscribe, browserLocale, serverLocale);
  const messages = locale === 'uk' ? uk : ru;

  return (
    <html lang={locale}>
      <body>
        <main className="fallback-shell" id="main-content">
          <h1>{messages.error.title}</h1>
          <p>{messages.error.description}</p>
          <button className="button" onClick={reset} type="button">
            {messages.error.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
