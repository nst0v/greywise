'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowDownWideNarrow, ChevronDown, Languages } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { directoryQuery, forumLanguages } from '@/modules/forum/directory';

import { readForum } from './api';
import { useForumDirectory } from './directory';
import ui from './directory.module.css';
import { ForumEmpty, ForumError, ForumLoading } from './feedback';
import styles from './forum.module.css';
import { useNextPage, useScrollRestoration } from './hooks';
import { useForumLabels } from './labels';
import { ThreadRow } from './thread-row';

import type { Locale } from '@/i18n/config';
import type { ForumListFilter, ForumPage, ForumThreadSummary } from '@/modules/forum/types';

export function ForumList({
  locale,
  categorySlug,
  initialThreads,
}: {
  locale: Locale;
  categorySlug?: string;
  initialThreads: ForumPage<ForumThreadSummary>;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const { category, filter, language, choices, route } = useForumDirectory();
  const threadQuery = directoryQuery(filter, language, categorySlug);
  function updateView(next: ForumListFilter, lang: string) {
    window.history.replaceState(null, '', route + directoryQuery(next, lang));
  }
  const list = useInfiniteQuery({
    queryKey: ['forum', 'threads', locale, categorySlug ?? '', filter, language],
    initialPageParam: undefined as string | undefined,
    initialData:
      filter === 'new' && !language
        ? { pages: [initialThreads], pageParams: [undefined] }
        : undefined,
    queryFn: ({ pageParam }) =>
      readForum<ForumPage<ForumThreadSummary>>('threads', {
        locale,
        category: categorySlug,
        filter,
        language: language || undefined,
        cursor: pageParam,
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const sentinel = useNextPage(list.hasNextPage, list.isFetchingNextPage, list.fetchNextPage);
  useScrollRestoration(
    `forum-scroll:${locale}:${categorySlug ?? ''}:${filter}:${language}`,
    Boolean(list.data),
  );
  const threads = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div>
      <div className={ui.filters}>
        <label>
          <ArrowDownWideNarrow size={18} aria-hidden />
          <span aria-hidden>{labels[filter]}</span>
          <ChevronDown size={16} aria-hidden />
          <select
            aria-label={t('filter')}
            value={filter}
            onChange={(event) => updateView(event.target.value as ForumListFilter, language)}
          >
            {choices.map((value) => (
              <option key={value} value={value}>
                {labels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Languages size={18} aria-hidden />
          <span aria-hidden>{language ? labels[language] : t('anyLanguage')}</span>
          <ChevronDown size={16} aria-hidden />
          <select
            aria-label={t('language')}
            value={language}
            onChange={(event) => updateView(filter, event.target.value)}
          >
            <option value="">{t('anyLanguage')}</option>
            {forumLanguages.map((value) => (
              <option key={value} value={value}>
                {labels[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {list.isPending ? <ForumLoading /> : null}
      {list.isError ? <ForumError retry={list.refetch} /> : null}
      {!list.isPending && !list.isError && !threads.length ? (
        <ForumEmpty search={filter !== 'new' || Boolean(language)} />
      ) : null}
      <ul className={ui.topics} aria-label={category?.title ?? t('all')}>
        {threads.map((thread) => (
          <ThreadRow
            key={thread.id}
            thread={thread}
            locale={locale}
            showCategory={!categorySlug}
            directoryQuery={threadQuery}
          />
        ))}
      </ul>
      <div ref={sentinel}>
        {list.hasNextPage ? (
          <button
            type="button"
            className={styles.button}
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? t('loading') : t('more')}
          </button>
        ) : null}
      </div>
    </div>
  );
}
