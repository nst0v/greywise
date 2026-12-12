'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useScrollRestoration } from '@/components/features/forum/hooks';
import { PillButton } from '@/components/ui/primitives';

import { fetchQuestions } from './api';
import { Composer } from './Composer';
import { QuestionCard } from './QuestionCard';
import styles from './questions.module.css';

import type { Locale } from '@/i18n/config';
import type { QuestionTab } from '@/modules/questions/policy';
import type { QuestionPage } from '@/modules/questions/read';

export function QuestionList({
  locale,
  initial,
  tab,
}: {
  locale: Locale;
  initial: QuestionPage;
  tab: QuestionTab;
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
    queryFn: ({ pageParam }) => fetchQuestions(locale, tab, pageParam),
    initialPageParam: undefined as string | undefined,
    initialData: { pages: [initial], pageParams: [undefined] },
    getNextPageParam: (page) => page.next ?? undefined,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const next = query.state.data?.pages[0]?.viewer.quota?.next;
      return next ? Math.max(5000, Date.parse(next) - Date.now() + 1000) : false;
    },
  });
  const viewer = list.data.pages[0]?.viewer ?? initial.viewer;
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
      <Composer locale={locale} viewer={viewer} />
      <nav className={styles.tabs} aria-label={t('tabs')}>
        {visible.map((name) => (
          <Link
            href={`/${locale}/questions?tab=${name}`}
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
    </>
  );
}
