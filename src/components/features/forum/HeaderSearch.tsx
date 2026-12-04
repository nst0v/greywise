'use client';

import { lazy, Suspense, useState } from 'react';

import styles from './forum.module.css';

import type { Locale } from '@/i18n/config';

const Search = lazy(async () => ({ default: (await import('./search')).ForumSearch }));

export function HeaderSearch({
  locale,
  label,
  loadingLabel,
}: {
  locale: Locale;
  label: string;
  loadingLabel: string;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className={styles.quick}
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>{label}</summary>
      {opened && (
        <Suspense
          fallback={
            <p className={styles.search} role="status">
              {loadingLabel}
            </p>
          }
        >
          <Search locale={locale} quick embedded />
        </Suspense>
      )}
      <noscript>
        <a href={`/${locale}/search`}>{label}</a>
      </noscript>
    </details>
  );
}
