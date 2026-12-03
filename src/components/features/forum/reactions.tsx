'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { reactionTypes } from '@/modules/schema/community-constants';

import { postForum, readForum } from './api';
import styles from './forum.module.css';
import { useForumLabels } from './labels';
import { ForumSheet } from './sheet';

import type { Locale } from '@/i18n/config';
import type { ForumAuthor, ForumPage, ForumReaction, ForumReactions } from '@/modules/forum/types';

export function ReactionIcon({ type }: { type: ForumReaction }) {
  const paths: Record<ForumReaction, string> = {
    fire: 'M12 2c1 5 5 5 5 10 0 3-2 6-5 6s-6-2-6-6c0-3 2-5 3-7 0 3 2 4 3 5 1-3 1-5 0-8Zm0 10c-1 2-2 3-2 4a2 2 0 0 0 4 0c0-1-1-2-2-4Z',
    heart: 'M12 20 4 12C-1 7 6 1 12 7c6-6 13 0 8 5Z',
    tears:
      'M12 22c5 0 9-4 9-9S17 4 12 4 3 8 3 13s4 9 9 9Zm-5-9 2-2m6 0 2 2m-8 4h6M5 8C5 6 4 4 3 3 2 4 1 6 1 8a2 2 0 0 0 4 0Z',
    laugh:
      'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM6 9l2-2 2 2m4 0 2-2 2 2M7 13h10c0 3-2 5-5 5s-5-2-5-5Z',
    clap: 'm8 13-3-7a1 1 0 0 1 2-1l4 7m-1-1L8 4a1 1 0 0 1 2-1l4 8m-1-1-1-6a1 1 0 0 1 2 0l2 8 2-2a1 1 0 0 1 2 1l-2 7c-1 4-6 5-9 2l-5-5a1 1 0 0 1 1-2l4 3M5 1 4 3m15-1 1 2M1 7l2 1',
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={paths[type]}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Reactions({
  collection,
  id,
  initial,
  locale,
  canReact,
  canModerate,
}: {
  collection: 'threads' | 'posts_forum';
  id: number;
  initial: ForumReactions;
  locale: Locale;
  canReact: boolean;
  canModerate: boolean;
}) {
  const t = useTranslations('forum');
  const labels = useForumLabels();
  const client = useQueryClient();
  const [counts, setCounts] = useState(initial);
  const [sheet, setSheet] = useState(false);
  const [reaction, setReaction] = useState<ForumReaction>('heart');
  useEffect(() => setCounts(initial), [initial]);
  const mutation = useMutation({
    mutationFn: ({ type, active }: { type: ForumReaction; active: boolean }) =>
      postForum('reaction', { collection, id, type, active, locale }),
    onMutate: async ({ type, active }) => {
      await client.cancelQueries({ queryKey: ['forum', 'thread'] });
      const previous = counts;
      setCounts((current) => ({
        ...current,
        [type]: { active, count: Math.max(0, current[type].count + (active ? 1 : -1)) },
      }));
      return previous;
    },
    onError: (_error, _input, previous) => {
      if (previous) setCounts(previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['forum'] }),
  });
  const reactors = useInfiniteQuery({
    queryKey: ['forum', 'reactors', collection, id, reaction],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      readForum<ForumPage<ForumAuthor>>('reactors', {
        collection,
        id: String(id),
        type: reaction,
        locale,
        cursor: pageParam,
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: canModerate && sheet,
  });
  return (
    <>
      <div className={styles.reactions}>
        {reactionTypes.map((type) => (
          <button
            key={type}
            className={styles.button}
            type="button"
            title={labels[type]}
            aria-label={`${labels[type]}: ${counts[type].count}`}
            aria-pressed={counts[type].active}
            disabled={!canReact || mutation.isPending}
            onClick={() => mutation.mutate({ type, active: !counts[type].active })}
          >
            <ReactionIcon type={type} />
            <span>{counts[type].count}</span>
          </button>
        ))}
        {canModerate ? (
          <button className={styles.button} type="button" onClick={() => setSheet(true)}>
            {t('reactors')}
          </button>
        ) : null}
      </div>
      {mutation.isError ? <p role="alert">{t('errorBody')}</p> : null}
      <ForumSheet open={sheet} onOpenChange={setSheet} title={t('reactors')}>
        <div className={styles.reactions}>
          {reactionTypes.map((type) => (
            <button
              key={type}
              className={styles.button}
              type="button"
              aria-label={labels[type]}
              aria-pressed={type === reaction}
              onClick={() => setReaction(type)}
            >
              <ReactionIcon type={type} />
            </button>
          ))}
        </div>
        {reactors.isPending ? <p role="status">{t('loading')}</p> : null}
        {reactors.isError ? <p role="alert">{t('errorBody')}</p> : null}
        <ul>
          {reactors.data?.pages
            .flatMap((page) => page.items)
            .map((author) => (
              <li key={author.id}>{`@${author.nickname}`}</li>
            ))}
        </ul>
        {reactors.hasNextPage ? (
          <button
            type="button"
            className={styles.button}
            disabled={reactors.isFetchingNextPage}
            onClick={() => void reactors.fetchNextPage()}
          >
            {t('more')}
          </button>
        ) : null}
      </ForumSheet>
    </>
  );
}
