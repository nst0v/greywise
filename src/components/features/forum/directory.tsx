'use client';

import { useQuery } from '@tanstack/react-query';
import { LogIn, Plus, Search } from 'lucide-react';
import Form from 'next/form';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { directoryQuery, directorySelection } from '@/modules/forum/directory';

import { readForum } from './api';
import { Composer } from './composer';
import ui from './directory.module.css';
import { ForumError } from './feedback';
import { FirstPostHint } from './first-post';
import { ForumSections } from './sections';

import type { Locale } from '@/i18n/config';
import type { ForumCategory, ForumViewer } from '@/modules/forum/types';

type DirectoryData = { categories: ForumCategory[]; viewer: ForumViewer };
type DirectoryView = ReturnType<typeof directorySelection> & {
  category?: ForumCategory;
  route: string;
  query: string;
};

const DirectoryContext = createContext<DirectoryView | null>(null);

export function useForumDirectory() {
  const view = useContext(DirectoryContext);
  if (!view) throw new Error('Missing forum directory');
  return view;
}

export function ForumDirectory({
  locale,
  initial,
  children,
}: {
  locale: Locale;
  initial: DirectoryData;
  children: ReactNode;
}) {
  const t = useTranslations('forum');
  const params = useParams<{ category?: string; slug?: string }>();
  const search = useSearchParams();
  const inThread = Boolean(params.slug);
  const pathname = usePathname();
  const composeRequested = !inThread && search.get('compose') === '1';
  const [composing, setComposing] = useState(false);
  useEffect(() => setComposing(false), [pathname]);
  const results = useRef<HTMLDivElement>(null);
  const wasThread = useRef(inThread);
  useLayoutEffect(() => {
    const opening = inThread && !wasThread.current;
    wasThread.current = inThread;
    const column = results.current;
    if (!opening || !column || window.location.hash) return;
    // Reveal the beginning of a long list's replacement without moving the pinned menu.
    const offset = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    if (column.getBoundingClientRect().top < offset)
      column.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [inThread]);
  const directory = useQuery({
    queryKey: ['forum', 'categories', locale],
    initialData: initial,
    queryFn: () => readForum<DirectoryData>('categories', { locale }),
  });
  const { viewer, categories } = directory.data;
  const selection = directorySelection(search, Boolean(viewer.id));
  const query = directoryQuery(selection.filter, selection.language);
  const slug = inThread ? search.get('section') : params.category;
  const category = categories.find((item) => item.slug === slug);
  const title = category?.title ?? t('title');
  const showHint = !category && !search.has('tour');
  const route = inThread
    ? '/' + locale + '/community' + (category ? '/' + category.slug : '')
    : pathname;
  const login = `/${locale}/auth/login?returnTo=${encodeURIComponent(route + '?compose=1')}`;

  return (
    <>
      <header className={ui.heading}>
        {inThread ? (
          <NextLink className={ui.directoryTitle} href={route + query}>
            {title}
          </NextLink>
        ) : (
          <h1>{title}</h1>
        )}
        <Form
          prefetch={false}
          action={`/${locale}/search`}
          className={ui.lookup}
          role="search"
          aria-label={t('search')}
        >
          <input
            type="search"
            name="q"
            maxLength={100}
            minLength={2}
            placeholder={t('find')}
            aria-label={t('search')}
            autoComplete="off"
          />
          <button type="submit" aria-label={t('search')} title={t('search')}>
            <Search size={19} aria-hidden />
          </button>
        </Form>
        {viewer.canPost ? (
          <button className={ui.compose} type="button" onClick={() => setComposing(true)}>
            <Plus size={19} aria-hidden />
            <span>{t('newThread')}</span>
          </button>
        ) : (
          !viewer.id && (
            <NextLink className={ui.compose} href={login}>
              <LogIn size={18} aria-hidden />
              <span>{t('signInToStart')}</span>
            </NextLink>
          )
        )}
      </header>
      <div className={ui.layout}>
        <ForumSections
          locale={locale}
          items={categories}
          inThread={inThread}
          current={category}
          query={query}
        >
          {showHint && (
            <FirstPostHint viewer={viewer} login={login} compose={() => setComposing(true)} />
          )}
        </ForumSections>
        <div className={ui.results} ref={results}>
          {directory.isError && <ForumError retry={directory.refetch} />}
          <DirectoryContext.Provider value={{ ...selection, category, route, query }}>
            {children}
          </DirectoryContext.Provider>
        </div>
      </div>
      {viewer.canPost && (
        <Composer
          key={route + viewer.id}
          locale={locale}
          ownerId={viewer.id}
          open={composing || composeRequested}
          onOpenChange={(open) => {
            setComposing(open);
            if (!open && composeRequested) window.history.replaceState(null, '', route + query);
          }}
          mode={{ kind: 'new', categories, category: category?.id }}
        />
      )}
    </>
  );
}
