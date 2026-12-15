import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';

import { DocumentBoundary } from '@/components/ui/document-boundary';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { loadNamespace } from '@/i18n/messages';
import { listPolls } from '@/modules/polls/read';
import { contentViewer } from '@/modules/public-content/service';
import { pollsHref } from '@/modules/questions/paths';
import { getSitePolicy } from '@/modules/settings/runtime';

import { PollCard } from './PollCard';
import styles from './polls.module.css';

import type { Locale } from '@/i18n/config';

type Props = { locale: Locale; page?: number; id?: number };

export function PollPage(props: Props) {
  return (
    <DocumentBoundary>
      <PollContent {...props} />
    </DocumentBoundary>
  );
}

async function PollContent({ locale, page, id }: Props) {
  const { features } = await getSitePolicy();
  if (!features.polls) notFound();
  const [polls, result] = await Promise.all([
    loadNamespace(locale, 'polls'),
    contentViewer().then((viewer) => listPolls(viewer, locale, { page, id })),
  ]);
  if (id && !result.items.length) notFound();
  const t = createTranslator({ locale, messages: { polls }, namespace: 'polls' });
  return (
    <main className={styles.page} id="main-content">
      <header className={styles.top}>
        {id ? (
          <NextLink className={styles.more} href={pollsHref(locale, features.questions)}>
            {t('archive')}
          </NextLink>
        ) : (
          <h1 className="brand-title">{t('title')}</h1>
        )}
        {result.editor && (
          <a
            className="pill-button pill-button--outline"
            href={id ? `/admin/collections/polls/${id}` : '/admin/collections/polls/create'}
          >
            {id ? t('edit') : t('new')}
          </a>
        )}
      </header>
      {result.items.map((poll) => (
        <PollCard key={poll.id} poll={poll} locale={locale} detail={Boolean(id)} />
      ))}
      {!result.items.length && (
        <p className={styles.empty}>
          {t('empty')}
          {features.forum && (
            <NextLink className={styles.more} href={`/${locale}/community`}>
              {t('forum')}
            </NextLink>
          )}
        </p>
      )}
      <nav className={styles.controls} aria-label={t('archive')}>
        {result.page > 1 && (
          <NextLink className={styles.more} href={`?page=${result.page - 1}`}>
            {t('prev')}
          </NextLink>
        )}
        {result.hasNext && (
          <NextLink className={styles.more} href={`?page=${result.page + 1}`}>
            {t('next')}
          </NextLink>
        )}
      </nav>
    </main>
  );
}
