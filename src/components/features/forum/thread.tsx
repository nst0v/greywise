'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  LockKeyhole,
  Pin,
  Send,
} from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import { BadgeChips } from '@/components/features/badges/BadgeChips';
import { LocalDate } from '@/components/ui/local-date';
import { PageLink as NextLink } from '@/components/ui/page-link';

import { postForum, readForum } from './api';
import { ForumError, ForumLoading } from './feedback';
import styles from './forum.module.css';
import { useNextPage } from './hooks';
import { useForumLabels } from './labels';
import { Moderation } from './moderation';
import { PostActions } from './post-actions';
import { Reactions } from './reactions';
import { ReviewNotice } from './review-notice';
import detail from './thread-detail.module.css';
import { threadHref } from './thread-row';

import type { Locale } from '@/i18n/config';
import type { ForumPost, ForumPostSort, ForumThreadPage, ForumViewer } from '@/modules/forum/types';

const postCollection = 'posts_forum';
const threadCollection = 'threads';
const sorts = ['oldest', 'newest', 'top'] as const;
const sortLabelKeys = { oldest: 'oldest', newest: 'newest', top: 'topReplies' } as const;

function PostBody({ post }: { post: ForumPost | ForumThreadPage['thread'] }) {
  const t = useTranslations('forum');
  if (post.deletedAt) return <p>{t('deleted')}</p>;
  return (
    <>
      <ReviewNotice
        status={post.moderationStatus}
        reason={post.moderationReason}
        minutes={post.averageReviewMinutes}
      />
      {'quote' in post && post.quote ? (
        <blockquote className={styles.quote}>{post.quote}</blockquote>
      ) : null}
      <div className={styles.body} dangerouslySetInnerHTML={{ __html: post.html }} />
      {post.images.length > 0 && (
        <div className={styles.attachments}>
          {post.images.map((image) => (
            <a href={image.url} key={image.id} target="_blank" rel="noopener">
              <Image
                src={image.url}
                alt={image.alt || t('imageAlt')}
                width={128}
                height={128}
                unoptimized
              />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

function PostBranch({
  post,
  childrenByParent,
  viewer,
  locale,
  thread,
  canReply,
}: {
  post: ForumPost;
  childrenByParent: Map<number, ForumPost[]>;
  viewer: ForumViewer;
  locale: Locale;
  thread: number;
  canReply: boolean;
}) {
  const t = useTranslations('forum');
  const children = childrenByParent.get(post.id) ?? [];
  return (
    <article
      className={`${styles.post} ${post.isOfficial ? styles.official : ''}`}
      id={`post-${post.id}`}
    >
      <div className={detail.byline}>
        <strong>{`@${post.author.nickname}`}</strong>
        <BadgeChips badges={post.author.badges} />
        {post.isOfficial ? <span className={styles.label}>{t('official')}</span> : null}
        <LocalDate value={post.createdAt} locale={locale} />
        {post.editedAt && !post.deletedAt ? <span>{t('edited')}</span> : null}
      </div>
      <PostBody post={post} />
      {!post.deletedAt ? (
        <Reactions
          collection={postCollection}
          id={post.id}
          initial={post.reactions}
          locale={locale}
          canReact={viewer.canPost}
          canModerate={viewer.canModerate}
        />
      ) : null}
      <PostActions
        item={post}
        collection={postCollection}
        thread={thread}
        viewer={viewer}
        locale={locale}
        canReply={canReply}
      />
      {children.length ? (
        <details className={styles.children} open={children.length < 4}>
          <summary>
            <ChevronDown size={16} aria-hidden />
            <span className="hover-underline">{t('replies', { count: children.length })}</span>
          </summary>
          {children.map((child) => (
            <PostBranch
              key={child.id}
              post={child}
              childrenByParent={childrenByParent}
              viewer={viewer}
              locale={locale}
              thread={thread}
              canReply={canReply}
            />
          ))}
        </details>
      ) : null}
    </article>
  );
}

export function ForumThreadView({
  locale,
  id,
  realtime,
  initial,
}: {
  locale: Locale;
  id: number;
  realtime: boolean;
  initial?: ForumThreadPage;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const client = useQueryClient();
  const [sort, setSort] = useState<ForumPostSort>('oldest');
  const [copied, setCopied] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const query = useInfiniteQuery({
    queryKey: ['forum', 'thread', locale, id, sort],
    initialPageParam: undefined as string | undefined,
    initialData:
      sort === 'oldest' && initial ? { pages: [initial], pageParams: [undefined] } : undefined,
    queryFn: ({ pageParam }) =>
      readForum<ForumThreadPage>('thread', { id: String(id), locale, sort, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const data = query.data?.pages[0];
  const posts = useMemo(() => query.data?.pages.flatMap((page) => page.posts) ?? [], [query.data]);
  const latest = data?.thread.lastPostAt ?? data?.thread.createdAt ?? new Date().toISOString();
  const activity = useQuery({
    queryKey: ['forum', 'activity', id, latest],
    queryFn: () =>
      readForum<{ count: number }>('activity', { thread: String(id), since: latest, locale }),
    enabled: Boolean(data) && !sseConnected,
    refetchInterval: 20000,
  });
  const hasData = Boolean(data);
  useEffect(() => {
    if (!realtime || !hasData) return;
    const source = new EventSource(
      `/api/forum/events?${new URLSearchParams({ thread: String(id), since: latest, locale })}`,
    );
    source.onopen = () => setSseConnected(true);
    const receive = (event: MessageEvent<string>) => {
      try {
        const payload: unknown = JSON.parse(event.data);
        if (
          payload &&
          typeof payload === 'object' &&
          'count' in payload &&
          typeof payload.count === 'number'
        )
          setLiveCount(payload.count);
      } catch {
        source.close();
        setSseConnected(false);
      }
    };
    source.addEventListener('replies', receive);
    source.onerror = () => {
      source.close();
      setSseConnected(false);
    };
    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [realtime, id, latest, locale, hasData]);
  const follow = useMutation({
    mutationFn: () => postForum('follow', { thread: id, active: !data?.thread.following, locale }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['forum', 'thread'] }),
  });
  const sentinel = useNextPage(query.hasNextPage, query.isFetchingNextPage, query.fetchNextPage);
  const childrenByParent = new Map<number, ForumPost[]>();
  const postIds = new Set(posts.map((post) => post.id));
  const roots: ForumPost[] = [];
  for (const post of posts) {
    if (post.parent && postIds.has(post.parent))
      childrenByParent.set(post.parent, [...(childrenByParent.get(post.parent) ?? []), post]);
    else roots.push(post);
  }
  if (query.isPending) return <ForumLoading />;
  if (query.isError || !data) return <ForumError retry={query.refetch} />;
  const { thread, viewer } = data;
  const canReply =
    viewer.canPost &&
    !thread.isLocked &&
    !thread.deletedAt &&
    (!thread.moderationStatus || thread.moderationStatus === 'visible');
  const newCount = sseConnected ? liveCount : (activity.data?.count ?? 0);
  function jumpNew() {
    setSort('newest');
    void client.invalidateQueries({ queryKey: ['forum', 'thread', locale, id] });
    setLiveCount(0);
    requestAnimationFrame(() =>
      document.getElementById('forum-replies')?.scrollIntoView({ block: 'start' }),
    );
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: thread.title, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
      }
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className={`${styles.reading} ${detail.thread}`}>
      <nav aria-label={t('back')}>
        <ol className={`${styles.breadcrumbs} ${detail.crumbs}`}>
          <li>
            <NextLink href={`/${locale}/community`}>
              <ArrowLeft size={17} aria-hidden />
              <span className="hover-underline">{t('title')}</span>
            </NextLink>
          </li>
          {thread.category.slug && thread.category.title && (
            <li>
              <ChevronRight size={15} aria-hidden />
              <NextLink href={`/${locale}/community/${thread.category.slug}`}>
                <span className="hover-underline">{thread.category.title}</span>
              </NextLink>
            </li>
          )}
        </ol>
      </nav>
      <header className={detail.headline}>
        {thread.isPinned || thread.isLocked ? (
          <div className={styles.meta}>
            {thread.isPinned && (
              <span className={styles.label}>
                <Pin size={14} aria-hidden />
                {t('pinned')}
              </span>
            )}
            {thread.isLocked && (
              <span className={styles.label}>
                <LockKeyhole size={14} aria-hidden />
                {t('locked')}
              </span>
            )}
          </div>
        ) : null}
        <h1>{thread.title}</h1>
        {thread.linkedContent ? (
          <NextLink className={detail.source} href={thread.linkedContent.url}>
            <span className="hover-underline">{t('openSource')}</span>
            <span className={thread.linkedContent.title === thread.title ? 'sr-only' : undefined}>
              {thread.linkedContent.title}
            </span>
            <ArrowUpRight size={18} aria-hidden />
          </NextLink>
        ) : null}
      </header>
      <article className={`${styles.post} ${thread.isOfficial ? styles.official : ''}`}>
        <div className={detail.byline}>
          <strong>{`@${thread.author.nickname}`}</strong>
          <BadgeChips badges={thread.author.badges} />
          {thread.isOfficial ? <span className={styles.label}>{t('official')}</span> : null}
          <LocalDate value={thread.createdAt} locale={locale} />
          {thread.editedAt ? <span>{t('edited')}</span> : null}
        </div>
        <PostBody post={thread} />
        {!thread.deletedAt ? (
          <Reactions
            collection={threadCollection}
            id={thread.id}
            initial={thread.reactions}
            locale={locale}
            canReact={viewer.canPost}
            canModerate={viewer.canModerate}
          />
        ) : null}
        <PostActions
          item={thread}
          collection={threadCollection}
          thread={id}
          viewer={viewer}
          locale={locale}
          canReply={canReply}
        >
          {!viewer.id && !thread.isLocked && !thread.deletedAt && (
            <NextLink
              className={detail.primary}
              href={`/${locale}/auth/login?returnTo=${encodeURIComponent(threadHref(id, locale))}`}
            >
              <span className="hover-underline">{t('login')}</span>
            </NextLink>
          )}
          {viewer.id ? (
            <button
              type="button"
              className={detail.follow}
              aria-pressed={thread.following}
              aria-label={thread.following ? t('unfollow') : t('follow')}
              title={thread.following ? t('unfollow') : t('follow')}
              disabled={follow.isPending}
              onClick={() => follow.mutate()}
            >
              {thread.following ? (
                <BellRing size={17} aria-hidden />
              ) : (
                <Bell size={17} aria-hidden />
              )}
              <span>{thread.following ? t('unfollow') : t('follow')}</span>
            </button>
          ) : null}
          <button
            type="button"
            className={detail.icon}
            aria-label={copied ? t('copied') : t('share')}
            title={copied ? t('copied') : t('share')}
            onClick={() => void share()}
          >
            {copied ? <Check size={18} aria-hidden /> : <Send size={18} aria-hidden />}
          </button>
          <Moderation thread={thread} viewer={viewer} locale={locale} />
        </PostActions>
        {follow.isError ? <p role="alert">{t('errorBody')}</p> : null}
      </article>
      <div className={detail.sort}>
        <h2>{t('replies', { count: thread.repliesCount })}</h2>
        {thread.repliesCount > 1 && (
          <select
            aria-label={t('sort')}
            value={sort}
            onChange={(event) => setSort(event.target.value as ForumPostSort)}
          >
            {sorts.map((value) => (
              <option value={value} key={value}>
                {labels[sortLabelKeys[value]]}
              </option>
            ))}
          </select>
        )}
      </div>
      {newCount > 0 ? (
        <button
          type="button"
          className={`${styles.button} ${styles.pill}`}
          onClick={() => void jumpNew()}
        >
          {t('newReplies', { count: newCount })}
        </button>
      ) : null}
      <section id="forum-replies" aria-label={t('replies', { count: thread.repliesCount })}>
        {!roots.length ? (
          <p>{t('emptyReplies')}</p>
        ) : (
          roots.map((post) => (
            <PostBranch
              key={post.id}
              post={post}
              childrenByParent={childrenByParent}
              viewer={viewer}
              locale={locale}
              thread={id}
              canReply={canReply}
            />
          ))
        )}
      </section>
      <div ref={sentinel}>
        {query.hasNextPage ? (
          <button
            type="button"
            className={styles.button}
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t('more')}
          </button>
        ) : null}
      </div>
    </div>
  );
}
