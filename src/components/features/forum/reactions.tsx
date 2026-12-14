'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { ReactionIcon } from '@/components/ui/reaction-icon';
import { reactionTypes } from '@/modules/schema/community-constants';

import { postForum, readForum } from './api';
import styles from './forum.module.css';
import { useForumLabels } from './labels';
import { ForumSheet } from './sheet';

import type { Locale } from '@/i18n/config';
import type { ForumAuthor, ForumPage, ForumReaction, ForumReactions } from '@/modules/forum/types';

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
            <ReactionIcon type={type} active={counts[type].active} />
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
              <ReactionIcon type={type} active={type === reaction} />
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
