'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, Bookmark, Share2, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PillButton } from '@/components/ui/primitives';
import { fanRequest } from '@/modules/fan-uploads/client';

import styles from './fans.module.css';

import type { Locale } from '@/i18n/config';
import type { FanItem } from '@/modules/fan-uploads/client';

export function FanActions({ item, locale }: { item: FanItem; locale: Locale }) {
  const t = useTranslations('fans');
  const cache = useQueryClient();
  const [liked, setLiked] = useState(item.liked ?? false);
  const [count, setCount] = useState(item.likesCount);
  const [favorite, setFavorite] = useState(item.favorited ?? false);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState('spam');
  const [notice, setNotice] = useState('');
  const discussAction = 'discuss';
  const deleteAction = 'delete';
  const reportOptions = [
    { value: 'spam', label: t('spam') },
    { value: 'copyright', label: t('copyright') },
    { value: 'harassment', label: t('harassment') },
    { value: 'other', label: t('other') },
  ];
  const mutation = useMutation({
    mutationFn: async (action: string) => {
      setNotice('');
      const result = await fanRequest<{ active?: boolean; url?: string; count?: number }>(action, {
        id: item.id,
        locale,
        ...(action === 'react'
          ? { active: !liked }
          : action === 'favorite'
            ? { active: !favorite }
            : action === 'report'
              ? { reason }
              : {}),
      });
      if (action === 'react') {
        setLiked(Boolean(result.active));
        if (result.count !== undefined) setCount(result.count);
      }
      if (action === 'favorite') setFavorite(Boolean(result.active));
      if (action === 'report') {
        setNotice(t('reported'));
        setReport(false);
      }
      if (action === 'delete') window.location.assign(`/${locale}/fans/mine`);
      if (result.url) window.location.assign(result.url);
      await cache.invalidateQueries({ queryKey: ['fans'] });
    },
    onError: () => setNotice(t('forbidden')),
  });
  const vote = useMutation({
    mutationFn: () => fanRequest('vote', { contestId: item.contest, uploadId: item.id }),
    onSuccess: () => setNotice(t('voted')),
    onError: () => setNotice(t('voteError')),
  });
  const share = async () => {
    const url = `${window.location.origin}/${locale}/fans/videos/${item.id}`;
    try {
      if (navigator.share) await navigator.share({ title: item.caption, url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice(url);
      }
    } catch {
      setNotice(t('error'));
    }
  };
  return (
    <div>
      <div className={styles.actions}>
        {item.status === 'approved' && (
          <>
            <button
              className="pill-button pill-button--outline"
              aria-pressed={liked}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate('react')}
            >
              <Heart aria-hidden="true" size={18} />
              {t('like')} {count}
            </button>
            <button
              className="pill-button pill-button--outline"
              aria-pressed={favorite}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate('favorite')}
            >
              <Bookmark aria-hidden="true" size={18} />
              {t('favorite')}
            </button>
            <button className="pill-button pill-button--outline" onClick={() => void share()}>
              <Share2 aria-hidden="true" size={18} />
              {t('share')}
            </button>
            <PillButton
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(discussAction)}
            >
              {t('discuss')}
            </PillButton>
            <button className="pill-button pill-button--outline" onClick={() => setReport(!report)}>
              <Flag aria-hidden="true" size={18} />
              {t('report')}
            </button>
            {item.contest && (
              <PillButton disabled={vote.isPending} onClick={() => vote.mutate()}>
                {t('vote')}
              </PillButton>
            )}
          </>
        )}
        {item.owned && (
          <>
            <PillButton
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(deleteAction)}
            >
              {t('delete')}
            </PillButton>
            {item.originalUrl && (
              <a className="pill-button pill-button--outline" href={item.originalUrl} download>
                {t('original')}
              </a>
            )}
          </>
        )}
      </div>
      {report && (
        <form
          className={styles.actions}
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate('report');
          }}
        >
          <label>
            {t('reportReason')}
            <select value={reason} onChange={(event) => setReason(event.target.value)}>
              {reportOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <PillButton type="submit" disabled={mutation.isPending}>
            {t('report')}
          </PillButton>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
