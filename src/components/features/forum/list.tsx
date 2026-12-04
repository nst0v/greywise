'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  Clapperboard,
  Image as ImageIcon,
  MessageCircle,
  Music2,
  Newspaper,
  Sparkles,
} from 'lucide-react';
import NextLink from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { LocalDate } from '@/components/ui/local-date';

import { readForum } from './api';
import { Composer } from './composer';
import { ForumEmpty, ForumError, ForumLoading } from './feedback';
import styles from './forum.module.css';
import { useNextPage, useScrollRestoration } from './hooks';
import { useForumLabels } from './labels';
import { ThreadRow } from './thread-row';

import type { Locale } from '@/i18n/config';
import type {
  ForumCategory,
  ForumListFilter,
  ForumPage,
  ForumThreadSummary,
  ForumViewer,
} from '@/modules/forum/types';

const filters = ['new', 'hot', 'top', 'unanswered', 'mine', 'followed'] as const;
const languageOptions = ['ru', 'uk'] as const;

function CategoryIcon({ name }: { name: string }) {
  const icons: Record<string, typeof MessageCircle> = {
    news: Newspaper,
    music: Music2,
    clips: Clapperboard,
    concerts: CalendarDays,
    events: CalendarDays,
    'fan-art': ImageIcon,
    fanArt: ImageIcon,
    'off-topic': MessageCircle,
    offTopic: MessageCircle,
    vip: Sparkles,
    'vip-lounge': Sparkles,
  };
  const Icon = icons[name] ?? MessageCircle;
  return <Icon aria-hidden="true" />;
}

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
  const [filter, setFilter] = useState<ForumListFilter>('new');
  const [language, setLanguage] = useState('');
  const search = useSearchParams();
  const [composing, setComposing] = useState(search.get('compose') === '1');
  const categories = useQuery({
    queryKey: ['forum', 'categories', locale],
    initialData: initialCategories,
    queryFn: () =>
      readForum<{ categories: ForumCategory[]; viewer: ForumViewer }>('categories', { locale }),
  });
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
      <header className={styles.header}>
        <div>
          <h1>{category?.title ?? t('title')}</h1>
          <p>{category?.description ?? t('intro')}</p>
        </div>
        <div className={styles.actions}>
          {categories.data?.viewer.canPost ? (
            <button
              className="pill-button pill-button--ink"
              type="button"
              onClick={() => setComposing(true)}
            >
              {t('newThread')}
            </button>
          ) : (
            <NextLink className={styles.button} href={`/${locale}/auth/login`}>
              {t('login')}
            </NextLink>
          )}
          <NextLink className={styles.button} href={`/${locale}/search`}>
            {t('search')}
          </NextLink>
        </div>
      </header>
      {categorySlug ? (
        <NextLink className={styles.button} href={`/${locale}/community`}>
          {t('all')}
        </NextLink>
      ) : (
        <section aria-label={t('categories')} className={styles.categories}>
          {categories.data?.categories.map((item) => (
            <article key={item.id} className={styles.category}>
              <NextLink href={`/${locale}/community/${item.slug}`}>
                <CategoryIcon name={item.icon || item.slug} />
                <span>{item.title}</span>
              </NextLink>
              <p>{item.description}</p>
              <div className={styles.meta}>
                <span>{t('threads', { count: item.threadsCount })}</span>
                <span>{t('replies', { count: item.postsCount })}</span>
                {item.isVipOnly ? <span>{t('vip')}</span> : null}
                {item.isAdult ? <span>{t('adult')}</span> : null}
              </div>
              <p className={styles.meta}>
                {item.lastPostAt ? (
                  <>
                    <span>{t('lastActivity')}</span>
                    <LocalDate value={item.lastPostAt} locale={locale} />
                  </>
                ) : (
                  t('noActivity')
                )}
              </p>
            </article>
          ))}
        </section>
      )}
      <div className={styles.controls}>
        <label>
          {t('filter')}
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as ForumListFilter)}
          >
            {filters.map((value) => (
              <option key={value} value={value}>
                {labels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('language')}
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="">{t('anyLanguage')}</option>
            {languageOptions.map((value) => (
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
      <ul className={styles.list}>
        {threads.map((thread) => (
          <ThreadRow key={thread.id} thread={thread} locale={locale} />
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
      {categories.data?.viewer.canPost ? (
        <Composer
          key={categories.data.viewer.id}
          locale={locale}
          ownerId={categories.data.viewer.id}
          open={composing}
          onOpenChange={setComposing}
          mode={{ kind: 'new', categories: categories.data.categories, category: category?.id }}
        />
      ) : null}
    </>
  );
}
