'use client';

import { Search as SearchIcon } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';

import { HeaderDisclosure } from '@/components/ui/header-disclosure';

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
    <HeaderDisclosure
      className={styles.quick}
      label={label}
      icon={<SearchIcon size={21} strokeWidth={1.7} aria-hidden />}
      onOpen={opened ? undefined : () => setOpened(true)}
    >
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
    </HeaderDisclosure>
  );
}
