import { ArrowUpRight, Bookmark, ChevronDown, LockKeyhole, Search } from 'lucide-react';
import Form from 'next/form';
import { createTranslator } from 'next-intl';

import { MutationButton } from '@/components/features/content/MutationButton';
import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as Link } from '@/components/ui/page-link';
import { loadNamespace } from '@/i18n/messages';
import { getFavoriteIds } from '@/modules/content-actions/state';
import { excerpt, postPreviews } from '@/modules/feed/home';
import { formats, series } from '@/modules/feed/series';
import { contentCopy } from '@/modules/public-content/copy';
import { contentViewer, type getCategories } from '@/modules/public-content/service';

import styles from './feed.module.css';

import type { Locale } from '@/i18n/config';
import type { ContentImage, ContentQuery, PublicContent } from '@/modules/public-content/types';

export async function SavedEmpty({ locale }: { locale: Locale }) {
  const t = createTranslator({
    locale,
    namespace: 'feed',
    messages: { feed: await loadNamespace(locale, 'feed') },
  });
  return <p className="content-empty">{t('emptySaved')}</p>;
}

export async function ArchiveLinks({
  locale,
  selected,
  expanded,
  saved,
  categories,
  listPath,
}: {
  locale: Locale;
  selected: ContentQuery;
  expanded: boolean;
  saved: boolean;
  categories: Awaited<ReturnType<typeof getCategories>>;
  listPath: string;
}) {
  const t = createTranslator({
    locale,
    namespace: 'feed',
    messages: { feed: await loadNamespace(locale, 'feed') },
  });
  const copy = contentCopy(locale);
  const journal = '/' + locale + '/journal';
  const all = !saved && !selected.format && !selected.series && !selected.category && !selected.tag;
  return (
    <>
      {!saved && (
        <Form
          action={`/${locale}${listPath}`}
          prefetch={false}
          role="search"
          aria-label={copy.search}
          className="archive-search"
        >
          {selected.series && <input type="hidden" name="series" value={selected.series} />}
          {selected.format && <input type="hidden" name="format" value={selected.format} />}
          <input
            key={selected.q}
            aria-label={copy.search}
            placeholder={copy.search}
            name="q"
            type="search"
            defaultValue={selected.q}
            maxLength={100}
          />
          <button type="submit" aria-label={copy.searchButton}>
            <Search size={18} aria-hidden="true" />
          </button>
        </Form>
      )}
      <div className={styles.filters}>
        <nav className="segmented-control" aria-label={t('topics')}>
          <Link aria-current={all ? 'page' : undefined} href={journal}>
            {t('all')}
          </Link>
          {Object.entries(formats).map(([id, label]) => (
            <Link
              aria-current={selected.format === id ? 'page' : undefined}
              href={journal + '?format=' + id}
              key={id}
            >
              {label[locale]}
            </Link>
          ))}
          {(await contentViewer()).user && (
            <Link href={journal + '?saved=1'} aria-current={saved ? 'page' : undefined}>
              <Bookmark size={15} aria-hidden="true" />
              {t('saved')}
            </Link>
          )}
        </nav>
        <details id="series" open={Boolean(selected.series || selected.category) || expanded}>
          <summary>
            {t('series')}
            <ChevronDown aria-hidden="true" size={16} />
          </summary>
          <nav aria-label={t('series')}>
            {Object.entries(series).map(([id, label]) => (
              <Link
                aria-current={selected.series === id ? 'page' : undefined}
                href={journal + '?series=' + id}
                key={id}
              >
                {label[locale]}
              </Link>
            ))}
          </nav>
          {categories.length > 0 && (
            <nav aria-label={copy.categories}>
              <Link href={journal}>{copy.all}</Link>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  aria-current={selected.category === category.slug ? 'page' : undefined}
                  href={journal + '/category/' + encodeURIComponent(category.slug)}
                >
                  {category.title}
                </Link>
              ))}
            </nav>
          )}
        </details>
      </div>
    </>
  );
}

export function PostLabel({ post, locale }: { post: PublicContent; locale: Locale }) {
  const label = post.series
    ? series[post.series][locale]
    : post.format
      ? formats[post.format][locale]
      : post.category?.title;
  return (
    <span className={styles.meta}>
      {label && <span>{label}</span>}
      {post.publishedAt && <LocalDate locale={locale} value={post.publishedAt} short />}
    </span>
  );
}

export function isWideCover(cover: ContentImage) {
  return Boolean(cover.width && cover.height && cover.width * 9 === cover.height * 16);
}

export async function PostRows({
  locale,
  posts,
  headingLevel = 3,
}: {
  locale: Locale;
  posts: PublicContent[];
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const copy = contentCopy(locale);
  const viewer = await contentViewer();
  const accessible = posts
    .filter((p) => p.gate === 'open' || p.gate === 'granted')
    .map((p) => p.id);
  const [previews, bookmarks, feed] = await Promise.all([
    postPreviews(
      locale,
      posts.filter((p) => !p.minLevel).map((p) => p.id),
    ),
    getFavoriteIds(viewer, accessible, 'posts'),
    loadNamespace(locale, 'feed'),
  ]);
  return (
    <div className={styles.rows}>
      {posts.map((post) => {
        const body = previews.get(post.id);
        const summary = post.description || excerpt(body);
        const inline =
          post.description &&
          body &&
          body.length + post.description.length <= 340 &&
          body !== post.description;
        return (
          <article key={post.id}>
            <Link href={'/' + locale + post.pathname} className={styles.entry}>
              {post.cover && (
                <ArtistImage
                  {...post.cover}
                  aspect={isWideCover(post.cover) ? '16:9' : '1:1'}
                  className={isWideCover(post.cover) ? styles.wide : undefined}
                  placeholderLabel={post.title}
                  fallbackLabel={feed.photoUnavailable}
                  sizes={
                    headingLevel === 3
                      ? '(min-width: 66rem) 19rem, (min-width: 48rem) 30vw, 110px'
                      : '150px'
                  }
                />
              )}
              <div className={styles.note}>
                <PostLabel post={post} locale={locale} />
                <Heading>{post.title}</Heading>
                {summary && <p>{summary}</p>}
                {inline && <p>{body}</p>}
              </div>
              {post.minLevel ? (
                <LockKeyhole aria-label={feed.private} className={styles.lock} size={20} />
              ) : !post.cover && headingLevel === 2 ? (
                <ArrowUpRight aria-hidden="true" size={24} />
              ) : null}
            </Link>
            {viewer.user && accessible.includes(post.id) && (
              <div className={styles.save}>
                <MutationButton
                  key={post.id + '-' + String(bookmarks.includes(post.id))}
                  kind="favorite"
                  collection={post.collection}
                  initialActive={bookmarks.includes(post.id)}
                  id={post.id}
                  locale={locale}
                  label={copy.favorite}
                  copy={copy}
                />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
