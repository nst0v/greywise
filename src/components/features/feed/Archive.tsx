import { ArrowDownRight, ArrowUpRight, Bookmark, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { createTranslator } from 'next-intl';

import { MutationButton } from '@/components/features/content/MutationButton';
import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { loadNamespace } from '@/i18n/messages';
import { getFavoriteIds } from '@/modules/content-actions/state';
import { excerpt, postPreviews } from '@/modules/feed/home';
import { formats, series } from '@/modules/feed/series';
import { contentCopy } from '@/modules/public-content/copy';
import { contentViewer } from '@/modules/public-content/service';

import styles from './feed.module.css';

import type { Locale } from '@/i18n/config';
import type { ContentQuery, PublicContent } from '@/modules/public-content/types';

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
}: {
  locale: Locale;
  selected: ContentQuery;
  expanded: boolean;
  saved: boolean;
}) {
  const t = createTranslator({
    locale,
    namespace: 'feed',
    messages: { feed: await loadNamespace(locale, 'feed') },
  });
  const journal = '/' + locale + '/journal';
  return (
    <div className={styles.filters}>
      <nav aria-label={t('topics')}>
        <a
          aria-current={!saved && !selected.format && !selected.series ? 'page' : undefined}
          href={journal}
        >
          <span className="hover-underline">{t('all')}</span>
        </a>
        {Object.entries(formats).map(([id, label]) => (
          <a
            aria-current={selected.format === id ? 'page' : undefined}
            href={journal + '?format=' + id}
            key={id}
          >
            <span className="hover-underline">{label[locale]}</span>
          </a>
        ))}
        {(await contentViewer()).user && (
          <a href={journal + '?saved=1'} aria-current={saved ? 'page' : undefined}>
            <Bookmark size={15} aria-hidden="true" />
            <span className="hover-underline">{t('saved')}</span>
          </a>
        )}
      </nav>
      <details id="series" open={Boolean(selected.series) || expanded}>
        <summary>
          <span className="hover-underline">{t('series')}</span>
          <ArrowDownRight aria-hidden="true" size={18} />
        </summary>
        <nav aria-label={t('series')}>
          {Object.entries(series).map(([id, label]) => (
            <a
              aria-current={selected.series === id ? 'page' : undefined}
              href={journal + '?series=' + id}
              key={id}
            >
              <span className="hover-underline">{label[locale]}</span>
            </a>
          ))}
        </nav>
      </details>
    </div>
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
  const [previews, bookmarks] = await Promise.all([
    postPreviews(
      locale,
      posts.filter((p) => !p.minLevel).map((p) => p.id),
    ),
    getFavoriteIds(viewer, accessible, 'posts'),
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
            <Link href={'/' + locale + post.pathname} className={styles.entry} prefetch={false}>
              {post.cover && (
                <ArtistImage
                  {...post.cover}
                  aspect="1:1"
                  placeholderLabel={post.title}
                  sizes="120px"
                />
              )}
              <div>
                <PostLabel post={post} locale={locale} />
                <Heading>
                  <span className="hover-underline">{post.title}</span>
                </Heading>
                {summary && <p>{summary}</p>}
                {inline && <p>{body}</p>}
              </div>
              {post.minLevel ? (
                <LockKeyhole aria-label="VIP" size={20} />
              ) : (
                <ArrowUpRight aria-hidden="true" size={24} />
              )}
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
