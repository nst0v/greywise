import { ChevronDown, ChevronLeft, ChevronRight, History, Plus } from 'lucide-react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { PageLink } from '@/components/ui/page-link';
import { loadNamespace } from '@/i18n/messages';
import { logger } from '@/lib/logger';
import { listPolls } from '@/modules/polls/read';
import { contentViewer } from '@/modules/public-content/service';
import { questionsHref } from '@/modules/questions/paths';

import { PollCard } from './PollCard';
import styles from './polls.module.css';
import { RetryPolls } from './RetryPolls';

import type { Locale } from '@/i18n/config';
import type { QuestionTab } from '@/modules/questions/policy';

type Props = { locale: Locale; page: number; tab: QuestionTab; live?: number; expanded?: boolean };

export async function PollPanel({ locale, page, tab, live = 1, expanded = false }: Props) {
  const [polls, data] = await Promise.all([
    loadNamespace(locale, 'polls'),
    contentViewer()
      .then((viewer) => listPolls(viewer, locale, { page, live }))
      .catch((err: unknown) => {
        logger.error({ err }, 'Unable to load polls on the questions page');
        return null;
      }),
  ]);
  const t = createTranslator({ locale, messages: { polls }, namespace: 'polls' });
  const items = data?.items ?? [];
  const [current, ...past] = items;
  const pagination = (section: 'polls' | 'poll-archive', position: number, total: number) => {
    if (total <= 1) return null;
    const active = section === 'polls';
    const href = (value: number) =>
      questionsHref(locale, {
        page: active ? data?.page : value,
        live: active ? value : data?.live,
        tab,
        section,
      });
    return (
      <nav className={styles.pagination} aria-label={active ? t('voting') : t('past')}>
        {position > 1 ? (
          <PageLink href={href(position - 1)} aria-label={t('prev')}>
            <ChevronLeft size={18} aria-hidden />
          </PageLink>
        ) : (
          <span aria-hidden>
            <ChevronLeft size={18} />
          </span>
        )}
        <span aria-live="polite">{t('counter', { position, total })}</span>
        {position < total ? (
          <PageLink href={href(position + 1)} aria-label={t('next')}>
            <ChevronRight size={18} aria-hidden />
          </PageLink>
        ) : (
          <span aria-hidden>
            <ChevronRight size={18} />
          </span>
        )}
      </nav>
    );
  };
  const livePages = data && pagination('polls', data.live, data.totalLive);
  const pastPages = data && pagination('poll-archive', data.page, data.totalPages);
  return (
    <NextIntlClientProvider messages={{ polls }}>
      <section id="polls" className={styles.panel} aria-labelledby="poll-title">
        <div className={`surface-olive ${styles.ballot}`}>
          <header className={styles.panelHeading}>
            <h2 className={styles.hand} id="poll-title">
              {t('title')}
            </h2>
            <svg
              className={styles.sketch}
              aria-hidden="true"
              viewBox="0 0 90 44"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 32c14 6 36-2 34-12-2-9-18 2-10 13 6 9 23 5 35-10" strokeDasharray="4 4" />
              <path d="M48 14 87 3 70 33l-7-11-15-8Zm15 8L87 3M63 22l-5 9 9-4" strokeWidth="1.5" />
            </svg>
          </header>
          {current && <PollCard key={current.id} poll={current} locale={locale} compact />}
          {livePages}
          {!data ? <RetryPolls /> : !items.length ? <p>{t('empty')}</p> : null}
          {data?.editor && (
            <PageLink className={styles.more} href="/admin/collections/polls/create">
              <Plus size={18} aria-hidden />
              {t('new')}
            </PageLink>
          )}
        </div>
        {data && past.length > 0 && (
          <details
            id="poll-archive"
            className={styles.archive}
            open={expanded || page > 1}
            key={page}
          >
            <summary>
              <History size={19} aria-hidden />
              {t('past')}
              <ChevronDown size={18} aria-hidden />
            </summary>
            {past.map((poll) => (
              <PollCard key={poll.id} poll={poll} locale={locale} compact />
            ))}
            {pastPages}
          </details>
        )}
      </section>
    </NextIntlClientProvider>
  );
}
