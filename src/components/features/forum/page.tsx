import { ArrowLeft } from 'lucide-react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { getLocale, setRequestLocale } from 'next-intl/server';
import { cache, type ReactNode } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { loadNamespace } from '@/i18n/messages';
import { readThread } from '@/modules/forum/detail';
import { forumViewer, listThreads, readCategories } from '@/modules/forum/queries';
import { forumContext } from '@/modules/forum/read';
import { recordForumView } from '@/modules/forum/views';

import { ForumDirectory } from './directory';
import ui from './directory.module.css';
import styles from './forum.module.css';
import { ForumList } from './list';
import { ForumSearch } from './search';
import { ForumThreadView } from './thread';

export type ForumPageProps = {
  params: Promise<{ locale: string; category?: string; slug?: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const pageContext = cache(async () => forumContext(new Headers(await headers())));

async function publicRead<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error && typeof error === 'object' && 'status' in error && error.status === 404) notFound();
    throw error;
  }
}

export async function ForumShell({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  if (!isLocale(locale)) notFound();
  const { payload, req } = await pageContext();
  const [categories, forum, safety, presentation] = await Promise.all([
    publicRead(() => readCategories(payload, req, locale)),
    loadNamespace(locale, 'forum'),
    loadNamespace(locale, 'safety'),
    loadNamespace(locale, 'presentation'),
  ]);
  return (
    <NextIntlClientProvider messages={{ forum, safety, presentation }}>
      <main className={styles.page} id="main-content">
        <ForumDirectory locale={locale} initial={{ categories, viewer: forumViewer(req) }}>
          {children}
        </ForumDirectory>
      </main>
    </NextIntlClientProvider>
  );
}

export async function ForumPage({
  params,
  searchParams,
  mode = 'list',
}: ForumPageProps & { mode?: 'list' | 'thread' | 'search' }) {
  const { locale, category, slug } = await params;
  if (!isLocale(locale) || !isEnabled('forum')) notFound();
  setRequestLocale(locale);
  if (mode === 'search') {
    const forum = await loadNamespace(locale, 'forum');
    const t = createTranslator({ locale, messages: { forum }, namespace: 'forum' });
    const query = await searchParams;
    return (
      <NextIntlClientProvider messages={{ forum }}>
        <main className={styles.page} id="main-content">
          <div className={ui.searchPage}>
            <NextLink href={`/${locale}/community`} className={ui.back}>
              <ArrowLeft size={18} aria-hidden />
              {t('back')}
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
        </main>
      </NextIntlClientProvider>
    );
  }
  const { payload, req } = await pageContext();
  if (mode === 'thread') {
    const id = slug ? Number(slug.match(/^(\d+)(?:-|$)/u)?.[1]) : 0;
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) notFound();
    const initial = await publicRead(() =>
      readThread(payload, req, { id, locale, sort: 'oldest' }),
    );
    await recordForumView(payload, req, id);
    const realtime = isEnabled('realtime');
    return <ForumThreadView id={id} locale={locale} realtime={realtime} initial={initial} />;
  }
  const initialThreads = await publicRead(() =>
    listThreads(payload, req, { locale, category, filter: 'new' }),
  );
  return <ForumList locale={locale} categorySlug={category} initialThreads={initialThreads} />;
}
