'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { postForum, readForum } from './api';
import styles from './forum.module.css';
import { ForumSheet } from './sheet';

import type { Locale } from '@/i18n/config';
import type { ForumCategory, ForumThread, ForumViewer } from '@/modules/forum/types';

export function Moderation({
  thread,
  viewer,
  locale,
}: {
  thread: ForumThread;
  viewer: ForumViewer;
  locale: Locale;
}) {
  const t = useTranslations('forum');
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [category, setCategory] = useState(String(thread.category.id));
  const [target, setTarget] = useState('');
  const categories = useQuery({
    queryKey: ['forum', 'categories', locale],
    queryFn: () => readForum<{ categories: ForumCategory[] }>('categories', { locale }),
    enabled: open && viewer.canModerate,
  });
  const action = useMutation({
    mutationFn: (input: object) => postForum('moderate', { thread: thread.id, locale, ...input }),
    onSuccess: async () => {
      setOpen(false);
      await client.invalidateQueries({ queryKey: ['forum'] });
    },
  });
  if (!viewer.canModerate && !viewer.isArtist) return null;
  return (
    <>
      <button className={styles.button} type="button" onClick={() => setOpen(true)}>
        {t('moderation')}
      </button>
      <ForumSheet open={open} onOpenChange={setOpen} title={t('moderation')}>
        <div className={styles.form}>
          <button
            className={styles.button}
            type="button"
            disabled={action.isPending}
            onClick={() => action.mutate({ action: 'pin', active: !thread.isPinned })}
          >
            {thread.isPinned ? t('unpin') : t('pin')}
          </button>
          {viewer.canModerate ? (
            <>
              <button
                className={styles.button}
                type="button"
                disabled={action.isPending}
                onClick={() => action.mutate({ action: 'lock', active: !thread.isLocked })}
              >
                {thread.isLocked ? t('unlock') : t('lock')}
              </button>
              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  action.mutate({ action: 'title', title });
                }}
              >
                <label className={styles.field}>
                  {t('threadTitle')}
                  <input
                    value={title}
                    maxLength={200}
                    required
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </label>
                <button className={styles.button} type="submit" disabled={action.isPending}>
                  {t('rename')}
                </button>
              </form>
              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  action.mutate({ action: 'move', category: Number(category) });
                }}
              >
                <label className={styles.field}>
                  {t('category')}
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    {categories.data?.categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button className={styles.button} type="submit" disabled={action.isPending}>
                  {t('move')}
                </button>
              </form>
              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  action.mutate({ action: 'merge', target: Number(target) });
                }}
              >
                <label className={styles.field}>
                  {t('mergeTarget')}
                  <input
                    required
                    type="number"
                    min={1}
                    value={target}
                    onChange={(event) => setTarget(event.target.value)}
                  />
                </label>
                <button className={styles.button} type="submit" disabled={action.isPending}>
                  {t('merge')}
                </button>
              </form>
              <button
                className={styles.button}
                type="button"
                disabled={action.isPending}
                onClick={() => action.mutate({ action: 'hide', active: true })}
              >
                {t('hide')}
              </button>
            </>
          ) : null}
          {action.isError ? <p role="alert">{t('errorBody')}</p> : null}
        </div>
      </ForumSheet>
    </>
  );
}
