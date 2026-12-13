'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowDownWideNarrow, ChevronDown, Languages, LogIn, Plus, Search } from 'lucide-react';
import Form from 'next/form';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { directoryQuery, directorySelection, forumLanguages } from '@/modules/forum/directory';

import { readForum } from './api';
import { Composer } from './composer';
import ui from './directory.module.css';
import { ForumEmpty, ForumError, ForumLoading } from './feedback';
import { FirstPostHint } from './first-post';
import styles from './forum.module.css';
import { useNextPage, useScrollRestoration } from './hooks';
import { useForumLabels } from './labels';
import { ForumSections } from './sections';
import { ThreadRow } from './thread-row';

import type { Locale } from '@/i18n/config';
import type {
  ForumCategory,
  ForumListFilter,
  ForumPage,
  ForumThreadSummary,
  ForumViewer,
} from '@/modules/forum/types';

export function ForumList({
  locale,
  category: categorySlug,
  initialCategories,
  initialThreads,
}: {
  locale: Locale;
  category?: string;
  initialCategories?: { categories: ForumCategory[]; viewer: ForumViewer };
  initialThreads?: ForumPage<ForumThreadSummary>;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const search = useSearchParams();
  const showHint = !categorySlug && !search.has('tour');
  const composeRequested = search.has('compose');
  const [composing, setComposing] = useState(search.get('compose') === '1');
  const categories = useQuery({
    queryKey: ['forum', 'categories', locale],
    initialData: initialCategories,
    queryFn: () =>
      readForum<{ categories: ForumCategory[]; viewer: ForumViewer }>('categories', { locale }),
  });
  const viewer = categories.data?.viewer;
  const { filter, language, choices } = directorySelection(search, Boolean(viewer?.id));
  const query = directoryQuery(filter, language);
  const route = '/' + locale + '/community' + (categorySlug ? '/' + categorySlug : '');
  const login = `/${locale}/auth/login?returnTo=${encodeURIComponent(route + '?compose=1')}`;
  function updateView(next: ForumListFilter, lang: string) {
    window.history.replaceState(null, '', route + directoryQuery(next, lang));
  }
  const list = useInfiniteQuery({
    queryKey: ['forum', 'threads', locale, categorySlug ?? '', filter, language],
    initialPageParam: undefined as string | undefined,
    initialData:
      filter === 'new' && !language && initialThreads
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
  const category = categories.data?.categories.find((item) => item.slug === categorySlug);
  const threads = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <>
      <header className={ui.heading}>
        <h1>{category?.title ?? t('title')}</h1>
        <Form
          prefetch={false}
          action={`/${locale}/search`}
          className={ui.lookup}
          role="search"
          aria-label={t('search')}
        >
          <input
            type="search"
            name="q"
            maxLength={100}
            minLength={2}
            placeholder={t('find')}
            aria-label={t('search')}
            autoComplete="off"
          />
          <button type="submit" aria-label={t('search')} title={t('search')}>
            <Search size={19} aria-hidden />
          </button>
        </Form>
        {viewer?.canPost ? (
          <button className={ui.compose} type="button" onClick={() => setComposing(true)}>
            <Plus size={19} aria-hidden />
            <span className="hover-underline">{t('newThread')}</span>
          </button>
        ) : (
          !viewer?.id && (
            <NextLink className={ui.compose} href={login}>
              <LogIn size={18} aria-hidden />
              <span className="hover-underline">{t('signInToStart')}</span>
            </NextLink>
          )
        )}
      </header>
      <div className={ui.layout}>
        <ForumSections
          locale={locale}
          items={categories.data?.categories ?? []}
          current={category}
          query={query}
        >
          {showHint && (
            <FirstPostHint viewer={viewer} login={login} compose={() => setComposing(true)} />
          )}
        </ForumSections>
        <div className={ui.results}>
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
          {categories.isPending || list.isPending ? <ForumLoading /> : null}
          {categories.isError || list.isError ? (
            <ForumError retry={() => Promise.all([categories.refetch(), list.refetch()])} />
          ) : null}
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
      </div>
      {categories.data?.viewer.canPost ? (
        <Composer
          key={route + categories.data.viewer.id}
          locale={locale}
          ownerId={categories.data.viewer.id}
          open={composing}
          onOpenChange={(open) => {
            setComposing(open);
            if (!open && composeRequested) updateView(filter, language);
          }}
          mode={{ kind: 'new', categories: categories.data.categories, category: category?.id }}
        />
      ) : null}
    </>
  );
}
