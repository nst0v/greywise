'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PickControl } from '@/components/features/polls/PickControl';
import { ReportButton } from '@/components/features/safety/tools';
import { PillButton } from '@/components/ui/primitives';
import { ReactionIcon } from '@/components/ui/reaction-icon';
import { fanRequest } from '@/modules/fan-uploads/client';

import styles from './fans.module.css';

import type { Locale } from '@/i18n/config';
import type { FanItem } from '@/modules/fan-uploads/client';

export function FanActions({ item, locale }: { item: FanItem; locale: Locale }) {
  const t = useTranslations('fans');
  const router = useRouter();
  const cache = useQueryClient();
  const [liked, setLiked] = useState(item.liked ?? false);
  const [count, setCount] = useState(item.likesCount);
  const [favorite, setFavorite] = useState(item.favorited ?? false);
  const [notice, setNotice] = useState('');
  const discussAction = 'discuss';
  const reportTarget = 'fanUploads';
  const deleteAction = 'delete';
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
            : {}),
      });
      if (action === 'react') {
        setLiked(Boolean(result.active));
        if (result.count !== undefined) setCount(result.count);
      }
      if (action === 'favorite') setFavorite(Boolean(result.active));
      if (action === 'delete') window.location.assign(`/${locale}/fans/mine`);
      if (action === discussAction) {
        if (!result.url?.startsWith(`/${locale}/community/t/`)) throw new Error('fan_discussion');
        router.push(result.url);
        return;
      }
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
              <ReactionIcon type="heart" size={22} outline={!liked} />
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
            <ReportButton collection={reportTarget} id={item.id} locale={locale} />
            {item.contest && (
              <PillButton disabled={vote.isPending} onClick={() => vote.mutate()}>
                {t('vote')}
              </PillButton>
            )}
            {(item.editorPick || item.canChoose) && (
              <PickControl
                id={item.id}
                selected={Boolean(item.editorPick)}
                canChoose={Boolean(item.canChoose)}
              />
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
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
