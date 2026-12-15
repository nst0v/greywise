import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { isEditor } from '@/access';
import { PollPanel } from '@/components/features/polls/PollPanel';
import { PillButton } from '@/components/ui/primitives';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { pageSchema } from '@/modules/polls/model';
import { contentViewer } from '@/modules/public-content/service';
import { questionsHref } from '@/modules/questions/paths';
import { readSchema } from '@/modules/questions/policy';
import { questionPage } from '@/modules/questions/read';
import { localizedMetadata } from '@/modules/seo/metadata';
import { getSitePolicy } from '@/modules/settings/runtime';

import { QuestionDetail, QuestionList } from './QuestionList';
import styles from './questions.module.css';

type Props = {
  params: Promise<{ locale: string; id?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};
export async function questionMetadata({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const [{ features }, questions] = await Promise.all([
    getSitePolicy(),
    loadNamespace(locale, 'questions'),
  ]);
  if (!features.questions) notFound();
  const t = createTranslator({ locale, messages: { questions }, namespace: 'questions' });
  return localizedMetadata({
    locale,
    pathname: id ? `/questions/${id}` : '/questions',
    title: t('title'),
    description: !id && features.polls ? t('description') : t('intro'),
  });
}

export async function QuestionsPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const query = await searchParams;
  const input = readSchema.safeParse({ locale, tab: id ? 'new' : query?.tab, id });
  if (!input.success) notFound();
  const { tab } = input.data;
  const [{ features }, { payload, user }, questions, safety, forum] = await Promise.all([
    getSitePolicy(),
    contentViewer(),
    loadNamespace(locale, 'questions'),
    loadNamespace(locale, 'safety'),
    loadNamespace(locale, 'forum'),
  ]);
  if (!features.questions || (tab === 'mine' && !user) || (tab === 'saved' && !isEditor(user)))
    notFound();
  const initial = await questionPage({ payload, user, features }, input.data);
  const entry = initial.entries[0];
  if (id && !entry) notFound();
  const shared = !id && features.polls;
  const page = shared ? pageSchema.parse(query?.page) : 1;
  const live = shared ? pageSchema.parse(query?.live) : 1;
  return (
    <NextIntlClientProvider messages={{ questions, safety, forum: { close: forum.close } }}>
      <main
        className={shared ? styles.shared : styles.page}
        id="main-content"
        data-questions={shared || undefined}
      >
        {id && entry ? (
          <>
            <header className={styles.heading}>
              <Link className={styles.link} href={questionsHref(locale)} prefetch={false}>
                {questions.all}
              </Link>
              <h1>{questions.title}</h1>
            </header>
            <QuestionDetail id={entry.id} locale={locale} initial={initial} />
            <PillButton href={questionsHref(locale, { section: 'ask' })} icon="plus">
              {questions.ask}
            </PillButton>
          </>
        ) : (
          <QuestionList initial={initial} locale={locale} tab={tab} page={page} live={live}>
            {shared ? (
              <PollPanel
                locale={locale}
                page={page}
                live={live}
                tab={tab}
                expanded={query?.page !== undefined}
              />
            ) : null}
          </QuestionList>
        )}
      </main>
    </NextIntlClientProvider>
  );
}
