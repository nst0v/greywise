'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowDown } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useScrollRestoration } from '@/components/features/forum/hooks';
import { PillButton } from '@/components/ui/primitives';
import { quotaRefreshDelay } from '@/modules/questions/countdown';
import { questionsHref } from '@/modules/questions/paths';

import { fetchQuestions } from './api';
import { Composer } from './Composer';
import { QuestionCard } from './QuestionCard';
import styles from './questions.module.css';

import type { Locale } from '@/i18n/config';
import type { QuestionTab } from '@/modules/questions/policy';
import type { QuestionPage } from '@/modules/questions/read';
import type { MouseEvent, ReactNode } from 'react';

export function QuestionDetail({
  locale,
  initial,
  id,
}: {
  locale: Locale;
  initial: QuestionPage;
  id: number;
}) {
  const t = useTranslations('questions');
  const detail = useQuery({
    queryKey: ['questions', locale, initial.viewer.id, 'detail', id],
    queryFn: () => fetchQuestions(locale, 'new', { id }),
    initialData: initial,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
  });
  const item = detail.data.entries[0];
  if (detail.isError || !item)
    return (
      <div role="alert">
        <p>{t('error')}</p>
        <PillButton onClick={() => void detail.refetch()}>{t('retry')}</PillButton>
      </div>
    );
  return <QuestionCard key={id} item={item} locale={locale} viewer={detail.data.viewer} detail />;
}

function jumpToQuestions(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const feed = document.getElementById('questions');
  if (!feed) return;
  event.preventDefault();
  if (window.location.hash !== '#questions') window.history.pushState(null, '', '#questions');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  feed.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
  feed.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' });
}

export function QuestionList({
  locale,
  initial,
  tab,
  page,
  live,
  children,
}: {
  locale: Locale;
  initial: QuestionPage;
  tab: QuestionTab;
  page: number;
  live: number;
  children: ReactNode;
}) {
  const t = useTranslations('questions');
  const tabs = {
    popular: { title: t('popular'), empty: t('empty') },
    new: { title: t('new'), empty: t('empty') },
    answered: { title: t('answered'), empty: t('emptyAnswered') },
    mine: { title: t('mine'), empty: t('emptyMine') },
    saved: { title: t('saved'), empty: t('emptySaved') },
  };
  const list = useInfiniteQuery({
    queryKey: ['questions', locale, initial.viewer.id, tab],
    queryFn: ({ pageParam }) => fetchQuestions(locale, tab, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    initialData: { pages: [initial], pageParams: [undefined] },
    getNextPageParam: (page) => page.next ?? undefined,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const next = query.state.data?.pages[0]?.viewer.quota?.next;
      return quotaRefreshDelay(next, Date.now());
    },
  });
  const viewer = list.data.pages[0]?.viewer ?? initial.viewer;
  const jump = children ? (
    <a className={styles.jump} href="#questions" onClick={jumpToQuestions}>
      {t('jump')} <ArrowDown size={16} aria-hidden />
    </a>
  ) : null;
  const showField = viewer.id && viewer.quota && viewer.canPost;
  const visible: QuestionTab[] = ['popular', 'new', 'answered'];
  if (viewer.id) visible.push('mine');
  if (viewer.editor) visible.push('saved');
  const seen = new Set<number>();
  const entries = list.data.pages
    .flatMap((page) => page.entries)
    .filter((entry) => !seen.has(entry.id) && seen.add(entry.id));
  useScrollRestoration(`questions:${locale}:${tab}:${viewer.id}`, !list.isPending);
  return (
    <>
      <div className={styles.opening}>
        <header className={styles.heading}>
          <div className={styles.controls}>
            <h1>{t('title')}</h1>
            {showField ? jump : null}
          </div>
          <p>{t('intro')}</p>
        </header>
        <Composer locale={locale} viewer={viewer}>
          {showField ? null : jump}
        </Composer>
      </div>
      {children}
      <section id="questions" aria-label={t('all')} className={styles.feed}>
        <nav className={`segmented-control ${styles.tabs}`} aria-label={t('tabs')}>
          {visible.map((name) => (
            <Link
              href={questionsHref(locale, { tab: name, page, live })}
              key={name}
              aria-current={tab === name ? 'page' : undefined}
              prefetch={false}
              scroll={false}
            >
              {tabs[name].title}
            </Link>
          ))}
        </nav>
        {entries.map((item) => (
          <QuestionCard key={item.id} locale={locale} item={item} viewer={viewer} />
        ))}
        {list.isError ? (
          <div role="alert">
            <p>{t('error')}</p>
            <PillButton onClick={() => void list.refetch()}>{t('retry')}</PillButton>
          </div>
        ) : !entries.length ? (
          <p className={styles.empty}>{tabs[tab].empty}</p>
        ) : null}
        {list.hasNextPage ? (
          <PillButton
            variant="outline"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? t('loading') : t('more')}
          </PillButton>
        ) : null}
      </section>
    </>
  );
}
