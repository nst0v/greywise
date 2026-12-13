'use client';

import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { ArrowUp, MessageCircle, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { readForum } from '@/components/features/forum/api';
import { RulesAcceptance } from '@/components/features/safety/tools';
import { LocalDate } from '@/components/ui/local-date';
import { PageLink as Link } from '@/components/ui/page-link';
import { Avatar } from '@/components/ui/primitives';
import { ReactionIcon } from '@/components/ui/reaction-icon';
import { commentOnPost, likePost, sharePost } from '@/modules/content-actions/post-client';

import styles from './post-actions.module.css';

import type { Locale } from '@/i18n/config';
import type { CommentPage } from '@/modules/content-actions/post-comments';
import type { ContentCopy } from '@/modules/public-content/copy';

type Props = {
  id: number;
  locale: Locale;
  title: string;
  href: string;
  copy: ContentCopy;
  hearts: { active: boolean; count: number };
  preview: CommentPage | null;
  signedIn: boolean;
};

function SharePost({ title, href, copy }: Pick<Props, 'title' | 'href' | 'copy'>) {
  const [url, setUrl] = useState('');
  const share = useMutation({
    networkMode: 'always',
    mutationFn: () => {
      const address = new URL(href, window.location.origin).href;
      setUrl(address);
      return sharePost(title, address);
    },
  });
  useEffect(() => {
    if (share.data !== 'copied') return;
    const timeout = setTimeout(share.reset, 3000);
    return () => clearTimeout(timeout);
  }, [share.data, share.reset]);

  return (
    <>
      <button
        type="button"
        className={styles.action}
        title={copy.share}
        aria-label={copy.share}
        disabled={share.isPending}
        onClick={() => share.mutate()}
      >
        <Send aria-hidden size={23} strokeWidth={1.8} />
      </button>
      {share.data === 'copied' && (
        <span className={styles.status} role="status">
          {copy.copied}
        </span>
      )}
      {share.data === 'manual' && (
        <label className={styles.manual}>
          {copy.copyPostLink}
          <input value={url} readOnly onFocus={(event) => event.target.select()} />
        </label>
      )}
    </>
  );
}

function CommentForm({
  id,
  locale,
  copy,
  login,
  signedIn,
  refresh,
}: Pick<Props, 'id' | 'locale' | 'copy' | 'signedIn'> & {
  login: string;
  refresh: () => Promise<unknown>;
}) {
  const [body, setBody] = useState('');
  const send = useMutation({
    mutationFn: (text: string) => commentOnPost(id, locale, text),
    onSuccess: async () => {
      setBody('');
      await refresh();
    },
  });
  if (!signedIn || send.error?.message === 'login')
    return (
      <Link className={styles.textLink} href={login}>
        <span className="hover-underline">{copy.signInToComment}</span>
      </Link>
    );
  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault();
        if (body.trim() && !send.isPending) send.mutate(body.trim());
      }}
    >
      <div className={styles.field}>
        <textarea
          rows={2}
          maxLength={5000}
          required
          placeholder={copy.writeComment}
          aria-label={copy.writeComment}
          value={body}
          readOnly={send.isPending}
          onChange={(event) => {
            if (send.isSuccess) send.reset();
            setBody(event.target.value);
          }}
        />
        <button
          type="submit"
          className={styles.submit}
          disabled={send.isPending || !body.trim()}
          title={copy.send}
          aria-label={copy.send}
        >
          <ArrowUp size={21} aria-hidden />
        </button>
      </div>
      {send.isPending && <p role="status">{copy.pending}</p>}
      {send.isSuccess && (
        <p role="status">{send.data.pending ? copy.commentReview : copy.commentSent}</p>
      )}
      {send.error?.message === 'rulesRequired' ? (
        <RulesAcceptance locale={locale} />
      ) : (
        send.isError && (
          <p role="alert">{send.error.message === 'rateLimit' ? copy.commentLimit : copy.error}</p>
        )
      )}
    </form>
  );
}

function MoreComments({ load, copy }: { load: () => void; copy: ContentCopy }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!button.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) load();
    });
    observer.observe(button.current);
    return () => observer.disconnect();
  }, [load]);
  return (
    <button type="button" ref={button} className={styles.textLink} onClick={load}>
      {copy.moreComments}
    </button>
  );
}

export function PostActions({ id, locale, title, href, copy, hearts, preview, signedIn }: Props) {
  const [expanded, setExpanded] = useState(false);
  const login = '/' + locale + '/auth/login?returnTo=' + encodeURIComponent(href);
  const likeLogin = login + encodeURIComponent('#discussion');
  const commentLogin = login + encodeURIComponent('#post-comments');
  useEffect(() => {
    if (signedIn && window.location.hash === '#post-comments') setExpanded(true);
  }, [signedIn]);
  const router = useRouter();
  const [saved, setSaved] = useState(hearts);
  const like = useMutation({
    onSuccess: (result) => setSaved(result),
    mutationFn: (active: boolean) => likePost(id, locale, active),
    onError: (error) => {
      if (error.message === 'login') router.push(likeLogin);
    },
  });
  const active = like.isPending ? like.variables : saved.active;
  const count = saved.count + Number(active) - Number(saved.active);
  const comments = useInfiniteQuery({
    queryKey: ['post-comments', locale, id],
    enabled: expanded && Boolean(preview),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      readForum<CommentPage>('comments', { id: String(id), locale, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const first = comments.data?.pages[0] ?? preview;
  const items =
    expanded && comments.data
      ? comments.data.pages.flatMap((page) => page.items)
      : first?.items.slice(0, 3);
  const commentLabel = expanded ? copy.collapseComments : copy.showComments;
  return (
    <section id="discussion" className={styles.section} aria-label={copy.postActions}>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          aria-pressed={active}
          title={active ? copy.unlikePost : copy.likePost}
          aria-label={
            (active ? copy.unlikePost : copy.likePost) + '. ' + copy.postLikesTotal + ' ' + count
          }
          disabled={like.isPending}
          onClick={() => (signedIn ? like.mutate(!saved.active) : router.push(likeLogin))}
        >
          <ReactionIcon type="heart" size={26} outline={!active} />
          <span aria-live="polite">{count}</span>
        </button>
        {first && (
          <button
            type="button"
            className={styles.action}
            title={commentLabel}
            aria-label={commentLabel + '. ' + copy.postCommentsTotal + ' ' + first.total}
            aria-controls="post-comments"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <MessageCircle size={25} strokeWidth={1.8} aria-hidden />
            <span aria-live="polite">{first.total}</span>
          </button>
        )}
        <SharePost title={title} href={href} copy={copy} />
      </div>
      {like.isError && like.error.message !== 'login' && <p role="alert">{copy.error}</p>}
      {first && (
        <div id="post-comments" className={styles.comments}>
          <div hidden={!expanded}>
            {first.locked ? (
              <p>{copy.commentsLocked}</p>
            ) : (
              <CommentForm
                {...{ id, locale, copy, signedIn }}
                login={commentLogin}
                refresh={() => comments.refetch()}
              />
            )}
          </div>
          {items?.length ? (
            <ul className={styles.list}>
              {items.map((item) => (
                <li key={item.id}>
                  <span aria-hidden>
                    <Avatar
                      src={item.avatar}
                      name={item.nickname ?? copy.commentAuthor}
                      className={styles.avatar}
                    />
                  </span>
                  <div className={styles.comment}>
                    <div className={styles.byline}>
                      <strong>{item.nickname ? '@' + item.nickname : copy.commentAuthor}</strong>
                      <LocalDate value={item.createdAt} locale={locale} />
                    </div>
                    <p>{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            !comments.isFetching && <p className={styles.status}>{copy.noComments}</p>
          )}
          {expanded && comments.isFetching && <p role="status">{copy.pending}</p>}
          {expanded && comments.isError && (
            <div role="alert">
              {copy.error}{' '}
              <button
                type="button"
                className={styles.textLink}
                onClick={() =>
                  void (comments.isFetchNextPageError
                    ? comments.fetchNextPage()
                    : comments.refetch())
                }
              >
                {copy.retryComments}
              </button>
            </div>
          )}
          {expanded && comments.hasNextPage && !comments.isError && !comments.isFetching && (
            <MoreComments copy={copy} load={() => void comments.fetchNextPage()} />
          )}
        </div>
      )}
    </section>
  );
}
