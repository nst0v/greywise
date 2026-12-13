'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Form from 'next/form';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';

import { readForum } from './api';
import ui from './directory.module.css';
import { ForumEmpty, ForumError, ForumLoading } from './feedback';
import styles from './forum.module.css';
import { useDebounced, useNextPage } from './hooks';
import { ThreadRow, threadHref } from './thread-row';

import type { Locale } from '@/i18n/config';
import type { ForumPage, ForumThreadSummary } from '@/modules/forum/types';
import type { FormEvent } from 'react';

export function ForumSearch({
  locale,
  quick = false,
  embedded = false,
  initial = '',
  label,
}: {
  locale: Locale;
  quick?: boolean;
  embedded?: boolean;
  initial?: string;
  label?: string;
}) {
  const t = useTranslations('forum');
  const [value, setValue] = useState(initial);
  const q = useDebounced(value.trim());
  const results = useInfiniteQuery({
    queryKey: ['forum', 'search', q, locale],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      readForum<ForumPage<ForumThreadSummary>>('search', { q, cursor: pageParam, locale }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: q.length >= 2,
  });
  const next = useNextPage(
    results.hasNextPage && !quick,
    results.isFetchingNextPage,
    results.fetchNextPage,
  );
  const items = results.data?.pages.flatMap((page) => page.items) ?? [];
  function submit(event: FormEvent<HTMLFormElement>) {
    if (!quick) event.preventDefault();
    else event.currentTarget.closest('details')?.removeAttribute('open');
  }
  const content = (
    <div className={styles.search}>
      <Form action={`/${locale}/search`} prefetch={false} onSubmit={submit}>
        <label className={styles.field}>
          {quick ? <span className="sr-only">{t('search')}</span> : t('searchHint')}
          <input
            className={styles.searchInput}
            type="search"
            name="q"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            minLength={2}
            maxLength={100}
            placeholder={t('searchPlaceholder')}
            autoComplete="off"
          />
        </label>
      </Form>
      {q.length >= 2 ? (
        <>
          {results.isPending ? <ForumLoading compact={quick} /> : null}
          {results.isError ? <ForumError retry={results.refetch} /> : null}
          {!results.isPending && !results.isError && !items.length ? <ForumEmpty search /> : null}
          {quick ? (
            <ul className={styles.searchResults}>
              {items.slice(0, 5).map((thread) => (
                <li key={thread.id}>
                  <NextLink href={threadHref(thread.id, locale)}>{thread.title}</NextLink>
                </li>
              ))}
              <li>
                <NextLink href={`/${locale}/search?q=${encodeURIComponent(q)}`}>
                  {t('searchMore')}
                </NextLink>
              </li>
            </ul>
          ) : (
            <ul className={ui.topics}>
              {items.map((thread) => (
                <ThreadRow key={thread.id} locale={locale} thread={thread} />
              ))}
            </ul>
          )}
          {!quick ? (
            <div ref={next}>
              {results.hasNextPage ? (
                <button
                  className={styles.button}
                  type="button"
                  disabled={results.isFetchingNextPage}
                  onClick={() => void results.fetchNextPage()}
                >
                  {t('more')}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
  if (quick && !embedded)
    return (
      <details className={styles.quick}>
        <summary>{label ?? t('search')}</summary>
        {content}
      </details>
    );
  return content;
}
