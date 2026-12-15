import { ChevronDown, History, Plus } from 'lucide-react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { PageLink } from '@/components/ui/page-link';
import { loadNamespace } from '@/i18n/messages';
import { logger } from '@/lib/logger';
import { listPolls } from '@/modules/polls/read';
import { contentViewer } from '@/modules/public-content/service';
import { pollsHref } from '@/modules/questions/paths';

import { PollCard } from './PollCard';
import styles from './polls.module.css';
import { RetryPolls } from './RetryPolls';

import type { Locale } from '@/i18n/config';
import type { QuestionTab } from '@/modules/questions/policy';

type Props = { locale: Locale; page: number; tab: QuestionTab };

export async function PollPanel({ locale, page, tab }: Props) {
  const [polls, data] = await Promise.all([
    loadNamespace(locale, 'polls'),
    contentViewer()
      .then((viewer) => listPolls(viewer, locale, { page }))
      .catch((err: unknown) => {
        logger.error({ err }, 'Unable to load polls on the questions page');
        return null;
      }),
  ]);
  const t = createTranslator({ locale, messages: { polls }, namespace: 'polls' });
  const items = data?.items ?? [];
  const current = items.filter((poll, index) => poll.open || index === 0);
  const past = items.filter((poll, index) => !poll.open && index > 0);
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
          {current.map((poll) => (
            <PollCard key={poll.id} poll={poll} locale={locale} compact />
          ))}
          {!data ? <RetryPolls /> : !items.length ? <p>{t('empty')}</p> : null}
          {data?.editor && (
            <PageLink className={styles.more} href="/admin/collections/polls/create">
              <Plus size={18} aria-hidden />
              {t('new')}
            </PageLink>
          )}
        </div>
        {past.length > 0 && (
          <details className={styles.archive} open={page > 1} key={page}>
            <summary>
              <History size={19} aria-hidden />
              {t('past')}
              <ChevronDown size={18} aria-hidden />
            </summary>
            {past.map((poll) => (
              <PollCard key={poll.id} poll={poll} locale={locale} compact />
            ))}
          </details>
        )}
        {data && (page > 1 || data.hasNext) && (
          <nav className={styles.controls} aria-label={t('archive')}>
            {page > 1 && (
              <PageLink className={styles.more} href={pollsHref(locale, true, page - 1, tab)}>
                {t('prev')}
              </PageLink>
            )}
            {data.hasNext && (
              <PageLink className={styles.more} href={pollsHref(locale, true, page + 1, tab)}>
                {t('next')}
              </PageLink>
            )}
          </nav>
        )}
      </section>
    </NextIntlClientProvider>
  );
}
