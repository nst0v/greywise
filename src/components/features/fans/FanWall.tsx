'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { ListSkeleton } from '@/components/ui/page-skeleton';
import { PillButton } from '@/components/ui/primitives';
import { fanCities } from '@/modules/fan-creations/cities';
import { fanRequest } from '@/modules/fan-uploads/client';

import { FanActions } from './FanActions';
import { FanCam } from './FanCam';
import styles from './fans.module.css';
import { FanVideoViewer } from './FanVideoViewer';
import { fanTabs, fanStatus, fanErrors } from './labels';
import { UploadSheet } from './UploadSheet';

import type { Locale } from '@/i18n/config';
import type { FanFeed } from '@/modules/fan-uploads/client';

export function FanWall({
  locale,
  mode = 'gallery',
  initialCity = '',
  initialContest = '',
}: {
  locale: Locale;
  mode?: 'gallery' | 'videos' | 'cam' | 'mine';
  initialCity?: string;
  initialContest?: string;
}) {
  const t = useTranslations('fans');
  const [upload, setUpload] = useState<{
    file?: File;
    trim?: { start: number; end: number };
  } | null>(null);
  const [tab, setTab] = useState('new');
  const [tag, setTag] = useState('');
  const [city, setCity] = useState(initialCity);
  const [contest, setContest] = useState(initialContest);
  const [fanCam, setFanCam] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const feed = useInfiniteQuery({
    queryKey: ['fans', mode, tab, tag, city, contest, fanCam],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        tab,
        tag,
        city,
        contest,
        cursor: pageParam,
        ...(mode === 'videos' ? { videos: 'true' } : {}),
        ...(fanCam ? { fanCam: 'true' } : {}),
      });
      for (const [key, value] of params) if (!value) params.delete(key);
      return fanRequest<FanFeed>(`${mode === 'mine' ? 'mine' : 'list'}?${params}`);
    },
    enabled: mode !== 'cam',
    getNextPageParam: (last) => last.nextCursor || undefined,
    refetchInterval: mode === 'mine' ? 10000 : false,
  });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: '200px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const navigation = [
    { path: 'gallery', label: t('gallery') },
    { path: 'videos', label: t('videos') },
    { path: 'map', label: t('map') },
    { path: 'contests', label: t('contests') },
    { path: 'mine', label: t('mine') },
  ];

  const viewAction = 'view';
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <main className={styles.page} id="main-content">
      <header className={styles.header}>
        {mode !== 'cam' && <p className={styles.annotation}>{t('intro')}</p>}
        <h1>{t(mode === 'gallery' ? 'title' : mode === 'cam' ? 'camera' : mode)}</h1>
        {mode !== 'cam' && (
          <>
            {' '}
            <nav className={styles.actions} aria-label={t('title')}>
              {navigation.map(({ path, label }) => (
                <NextLink
                  className="pill-button pill-button--outline"
                  key={path}
                  href={`/${locale}/fans/${path}`}
                >
                  {label}
                </NextLink>
              ))}
            </nav>
            <div className={styles.actions}>
              <PillButton onClick={() => setUpload({})}>{t('upload')}</PillButton>
              <PillButton variant="outline" href={`/${locale}/fans/cam`}>
                {t('camera')}
              </PillButton>
            </div>
          </>
        )}
      </header>
      {mode === 'cam' ? (
        <FanCam locale={locale} onConfirm={(file, trim) => setUpload({ file, trim })} />
      ) : (
        <>
          <div className={styles.filters}>
            <label>
              {t('gallery')}
              <select value={tab} onChange={(event) => setTab(event.target.value)}>
                {fanTabs(t).map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('tag')}
              <input maxLength={30} value={tag} onChange={(event) => setTag(event.target.value)} />
            </label>
            <label>
              {t('city')}
              <select value={city} onChange={(event) => setCity(event.target.value)}>
                <option value="">{t('all')}</option>
                {fanCities.map((value) => (
                  <option key={value.id} value={value.id}>
                    {value[locale]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('contest')}
              <input
                type="number"
                min={1}
                value={contest}
                onChange={(event) => setContest(event.target.value)}
              />
            </label>
            {mode === 'videos' && (
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={fanCam}
                  onChange={(event) => setFanCam(event.target.checked)}
                />
                {t('fanCam')}
              </label>
            )}
          </div>
          {feed.isLoading && <ListSkeleton label={t('loading')} variant="gallery" />}
          {feed.isError && (
            <div role="alert">
              <p>
                {feed.error instanceof Error
                  ? (fanErrors(t)[feed.error.message] ?? t('error'))
                  : t('error')}
              </p>
              <PillButton onClick={() => void feed.refetch()}>{t('retry')}</PillButton>
            </div>
          )}
          {!feed.isLoading && !feed.isError && !items.length && <p>{t('empty')}</p>}
          <div className={mode === 'videos' ? styles.reels : styles.gallery}>
            {items.map((item) => (
              <article key={item.id} className={styles.creation}>
                <NextLink
                  href={`/${locale}/fans/videos/${item.id}`}
                  onClick={(event) => {
                    if (mode === 'videos') {
                      event.preventDefault();
                      setViewer(items.findIndex((entry) => entry.id === item.id));
                      void fanRequest(viewAction, { id: item.id, locale }).catch(() => undefined);
                    }
                  }}
                >
                  {(item.imageUrl || item.posterUrl) && (
                    <Image
                      className={styles.image}
                      src={item.imageUrl || item.posterUrl || ''}
                      alt=""
                      width={800}
                      height={item.kind === 'video' ? 1422 : 800}
                      unoptimized
                    />
                  )}
                  {item.textBody && <p className={styles.quote}>{item.textBody}</p>}
                  {!item.posterUrl && item.kind === 'video' && (
                    <div className={styles.videoPlaceholder}>{t('videos')}</div>
                  )}
                  {item.isFanVideoOfTheWeek && <p>{t('pinned')}</p>}
                  <h2>{item.caption || t('open')}</h2>
                </NextLink>
                <div>
                  <NextLink href={`/${locale}/fans/${item.author.nickname}`}>
                    @{item.author.nickname}
                  </NextLink>
                  {item.owned && (
                    <p>
                      {fanStatus(t)[item.status]}
                      {item.rejectedReason &&
                        ` — ${fanErrors(t)[item.rejectedReason] ?? item.rejectedReason}`}
                    </p>
                  )}
                  <p>{t('views', { count: item.viewsCount })}</p>
                  {item.votesCount != null && <p>{t('votesCount', { count: item.votesCount })}</p>}
                </div>
                <FanActions key={item.id} item={item} locale={locale} />
              </article>
            ))}
          </div>
          <div ref={sentinel}>
            {feed.hasNextPage && (
              <PillButton
                disabled={feed.isFetchingNextPage}
                onClick={() => void feed.fetchNextPage()}
              >
                {feed.isFetchingNextPage ? t('loading') : t('more')}
              </PillButton>
            )}
          </div>
        </>
      )}
      {viewer !== null && (
        <FanVideoViewer
          items={items}
          index={viewer}
          onSelect={(index) => {
            setViewer(index);
            const item = items[index];
            if (item) void fanRequest(viewAction, { id: item.id, locale }).catch(() => undefined);
          }}
          onClose={() => setViewer(null)}
          renderActions={(item) => <FanActions key={item.id} item={item} locale={locale} />}
        />
      )}
      {upload && <UploadSheet locale={locale} {...upload} onClose={() => setUpload(null)} />}
    </main>
  );
}
