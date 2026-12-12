import { ArrowDownRight, ArrowUpRight, Bookmark, LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { createTranslator } from 'next-intl';

import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { loadNamespace } from '@/i18n/messages';
import { excerpt, postPreviews } from '@/modules/feed/home';
import { formats, series } from '@/modules/feed/series';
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
        <Link
          aria-current={!saved && !selected.format && !selected.series ? 'page' : undefined}
          href={journal}
        >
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
      <details id="series" open={Boolean(selected.series) || expanded}>
        <summary>
          {t('series')}
          <ArrowDownRight aria-hidden="true" size={18} />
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
  const previews = await postPreviews(
    locale,
    posts.filter((p) => !p.minLevel).map((p) => p.id),
  );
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
                <Heading>{post.title}</Heading>
                {summary && <p>{summary}</p>}
                {inline && <p>{body}</p>}
              </div>
              {post.minLevel ? (
                <LockKeyhole aria-label="VIP" size={20} />
              ) : (
                <ArrowUpRight aria-hidden="true" size={24} />
              )}
            </Link>
          </article>
        );
      })}
    </div>
  );
}
