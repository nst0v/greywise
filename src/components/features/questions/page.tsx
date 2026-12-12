import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { isEditor } from '@/access';
import { PillButton } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { questionId, readSchema } from '@/modules/questions/policy';
import { questionPage, questionReader } from '@/modules/questions/read';
import { localizedMetadata } from '@/modules/seo/metadata';

import { QuestionCard } from './QuestionCard';
import { QuestionList } from './QuestionList';
import styles from './questions.module.css';

type Props = {
  params: Promise<{ locale: string; id?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};
export async function questionMetadata({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !isEnabled('questions')) notFound();
  const questions = await loadNamespace(locale, 'questions');
  const t = createTranslator({ locale, messages: { questions }, namespace: 'questions' });
  return localizedMetadata({
    locale,
    pathname: id ? `/questions/${id}` : '/questions',
    title: t('title'),
    description: t('intro'),
  });
}

export async function QuestionsPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !isEnabled('questions')) notFound();
  setRequestLocale(locale);
  const query = await searchParams;
  const input = readSchema.safeParse({ locale, tab: id ? 'new' : query?.tab });
  const number = questionId.optional().safeParse(id);
  if (!input.success || !number.success) notFound();
  const { tab } = input.data;
  const [reader, questions, safety] = await Promise.all([
    questionReader(new Headers(await headers())),
    loadNamespace(locale, 'questions'),
    loadNamespace(locale, 'safety'),
  ]);
  if ((tab === 'mine' && !reader.user) || (tab === 'saved' && !isEditor(reader.user))) notFound();
  const initial = await questionPage(reader, { ...input.data, id: number.data });
  const entry = initial.entries[0];
  if (id && !entry) notFound();
  return (
    <NextIntlClientProvider messages={{ questions, safety }}>
      <main className={styles.page} id="main-content">
        <header className={styles.heading}>
          {id ? (
            <Link className={styles.link} href={`/${locale}/questions`} prefetch={false}>
              {questions.all}
            </Link>
          ) : null}
          <h1>{questions.title}</h1>
          {!id ? <p>{questions.intro}</p> : null}
        </header>
        {id && entry ? (
          <>
            <QuestionCard
              key={entry.id}
              item={entry}
              locale={locale}
              viewer={initial.viewer}
              detail
            />
            <PillButton href={`/${locale}/questions#ask`} icon="plus">
              {questions.ask}
            </PillButton>
          </>
        ) : (
          <QuestionList initial={initial} locale={locale} tab={tab} />
        )}
      </main>
    </NextIntlClientProvider>
  );
}
