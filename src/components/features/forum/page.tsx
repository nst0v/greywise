import { ArrowLeft } from 'lucide-react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { readThread } from '@/modules/forum/detail';
import { forumViewer, listThreads, readCategories } from '@/modules/forum/queries';
import { forumContext } from '@/modules/forum/read';
import { recordForumView } from '@/modules/forum/views';

import ui from './directory.module.css';
import styles from './forum.module.css';
import { ForumList } from './list';
import { ForumSearch } from './search';
import { ForumThreadView } from './thread';

import type { ReactNode } from 'react';

export type ForumPageProps = {
  params: Promise<{ locale: string; category?: string; slug?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

async function publicRead<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) notFound();
    throw error;
  }
}

export async function ForumPage({
  params,
  searchParams,
  mode = 'list',
}: ForumPageProps & { mode?: 'list' | 'thread' | 'search' }) {
  const { locale, category, slug } = await params;
  if (!isLocale(locale) || !isEnabled('forum')) notFound();
  setRequestLocale(locale);
  const [forum, safety, presentation] = await Promise.all([
    loadNamespace(locale, 'forum'),
    loadNamespace(locale, 'safety'),
    mode === 'list' && !category ? loadNamespace(locale, 'presentation') : undefined,
  ]);
  const t = createTranslator({ locale, messages: { forum }, namespace: 'forum' });
  const query = await searchParams;
  const realtime = isEnabled('realtime');
  let content: ReactNode;
  if (mode === 'search')
    content = (
      <div className={ui.searchPage}>
        <NextLink href={`/${locale}/community`} className={ui.back}>
          <ArrowLeft size={18} aria-hidden />
          <span className="hover-underline">{t('back')}</span>
        </NextLink>
        <header className={ui.heading}>
          <h1>{t('search')}</h1>
        </header>
        <ForumSearch
          key={String(query?.q ?? '')}
          locale={locale}
          initial={typeof query?.q === 'string' ? query.q : ''}
        />
      </div>
    );
  else {
    const { payload, req } = await forumContext(new Headers(await headers()));
    if (mode === 'thread') {
      const id = slug ? Number(slug.match(/^(\d+)(?:-|$)/u)?.[1]) : 0;
      if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) notFound();
      const initial = await publicRead(() =>
        readThread(payload, req, { id, locale, sort: 'oldest' }),
      );
      await recordForumView(payload, req, id);
      content = <ForumThreadView id={id} locale={locale} realtime={realtime} initial={initial} />;
    } else {
      const [categories, initialThreads] = await publicRead(() =>
        Promise.all([
          readCategories(payload, req, locale),
          listThreads(payload, req, { locale, category, filter: 'new' }),
        ]),
      );
      content = (
        <ForumList
          locale={locale}
          category={category}
          initialCategories={{ categories, viewer: forumViewer(req) }}
          initialThreads={initialThreads}
        />
      );
    }
  }
  return (
    <NextIntlClientProvider messages={{ forum, safety, ...(presentation ? { presentation } : {}) }}>
      <main className={styles.page} id="main-content">
        {content}
      </main>
    </NextIntlClientProvider>
  );
}
