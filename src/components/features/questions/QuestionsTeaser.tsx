import { ArrowUpRight, Heart } from 'lucide-react';
import { headers } from 'next/headers';
import Link from 'next/link';
import { createTranslator } from 'next-intl';

import { isEditor } from '@/access';
import { SectionShell } from '@/components/brand/compositions';
import { PillButton } from '@/components/ui/primitives';
import { ReactionIcon } from '@/components/ui/reaction-icon';
import { isEnabled } from '@/config/features';
import { loadNamespace } from '@/i18n/messages';
import { questionReader, readQuestions } from '@/modules/questions/read';

import styles from './questions.module.css';

import type { Locale } from '@/i18n/config';

type Props = { locale: Locale };

export async function QuestionsTeaser({ locale }: Props) {
  if (!isEnabled('questions')) return null;
  const reader = await questionReader(new Headers(await headers()));
  const [questions, recent, popular] = await Promise.all([
    loadNamespace(locale, 'questions'),
    readQuestions(reader, { locale, tab: 'answered', limit: 1 }),
    readQuestions(reader, { locale, tab: 'popular', limit: 1 }),
  ]);
  const items = [...recent.entries, ...popular.entries];
  if (!items.length) return null;
  const t = createTranslator({ locale, messages: { questions }, namespace: 'questions' });
  return (
    <SectionShell title={t('teaser')} surface="olive" className={styles.teaser} id="questions">
      <div className={styles.excerpts}>
        {items.map((item) => (
          <Link
            className={styles.excerpt}
            key={item.id}
            href={`/${locale}/questions/${item.id}`}
            prefetch={false}
          >
            <span className={styles.meta}>
              {item.answer ? t('answer') : t('waiting')}{' '}
              <ArrowUpRight aria-hidden="true" size={18} />
            </span>
            <h3 lang={item.language === 'other' ? undefined : item.language}>
              <span className="hover-underline">{item.body}</span>
            </h3>
            {item.answer ? (
              <p>{item.answer.body || item.answer.links[0]?.title}</p>
            ) : (
              <span className={styles.meta}>
                {item.liked ? (
                  <ReactionIcon type="heart" size={22} />
                ) : (
                  <Heart size={20} aria-hidden="true" />
                )}
                <span className="sr-only">{t('like')}</span>
                {item.likes}
              </span>
            )}
          </Link>
        ))}
      </div>
      <div className={styles.controls}>
        <PillButton variant="cream" href={`/${locale}/questions#ask`} icon="plus">
          {t('ask')}
        </PillButton>
        <Link href={`/${locale}/questions`} className={styles.link} prefetch={false}>
          {t('all')}
        </Link>
      </div>
    </SectionShell>
  );
}

export async function QuestionLinks({
  locale,
  collection,
  id,
}: Props & { collection: 'posts' | 'videos'; id: number }) {
  if (!isEnabled('questions')) return null;
  const reader = await questionReader(new Headers(await headers()));
  const { entries } = await readQuestions(reader, {
    locale,
    tab: 'answered',
    source: { collection, id },
    limit: 3,
  });
  if (!entries.length) return null;
  const questions = await loadNamespace(locale, 'questions');
  const t = createTranslator({ locale, messages: { questions }, namespace: 'questions' });
  return (
    <aside className={styles.links}>
      <strong>{t('from')}</strong>
      {entries.map((item) => (
        <Link
          key={item.id}
          href={`/${locale}/questions/${item.id}`}
          className={styles.link}
          prefetch={false}
        >
          {item.body}
        </Link>
      ))}
    </aside>
  );
}

const queueTabs = ['popular', 'new', 'saved'] as const;

export async function QuestionQueue({ locale }: Props) {
  if (!isEnabled('questions')) return null;
  const reader = await questionReader(new Headers(await headers()));
  if (!isEditor(reader.user)) return null;
  const [questions, { entries }] = await Promise.all([
    loadNamespace(locale, 'questions'),
    readQuestions(reader, { locale, tab: 'popular', limit: 3 }),
  ]);
  const t = createTranslator({ locale, messages: { questions }, namespace: 'questions' });
  return (
    <section aria-label={t('queue')}>
      <h2>{t('queue')}</h2>
      <nav className="greywiese-admin-actions">
        {queueTabs.map((tab) => (
          <Link
            key={tab}
            href={`/${locale}/questions?tab=${tab}`}
            className="greywiese-admin-button"
            prefetch={false}
          >
            {t(tab)}
          </Link>
        ))}
      </nav>
      {entries.length ? (
        <ol>
          {entries.map((item) => (
            <li key={item.id}>
              <Link
                href={`/${locale}/questions/${item.id}#answer`}
                prefetch={false}
                className={styles.adminQuestion}
              >
                <span>
                  <ReactionIcon type="heart" size={18} /> {item.likes}
                </span>{' '}
                <span>{item.body}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p>{t('empty')}</p>
      )}
    </section>
  );
}
