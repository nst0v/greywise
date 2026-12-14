import {
  ArrowUpRight,
  ChartNoAxesColumn,
  Clapperboard,
  Images,
  MapPinned,
  MessageCircleQuestion,
  Trophy,
  Vote,
  Video,
} from 'lucide-react';
import { headers } from 'next/headers';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { FloatingReelCard, ViewfinderCTA } from '@/components/brand';
import { FanMap } from '@/components/features/fan-map/FanMap';
import { HomeFanPicks } from '@/components/features/polls/HomePanels';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { getCatalog } from '@/i18n/messages';
import { logger } from '@/lib/logger';
import { AuthError } from '@/modules/auth/guards';
import { getBadgeCatalog, getBadgeState, getFanHubCounters } from '@/modules/badges/read';
import { listFanOfMonth } from '@/modules/fan-creations/contests';
import { getFanMap } from '@/modules/fan-map/server';
import { runFanRead } from '@/modules/fan-uploads/read';
import { getSitePolicy } from '@/modules/settings/runtime';

import { BadgeArt } from './BadgeArt';
import { Checklist } from './Checklist';
import styles from './hub.module.css';
import { HubCounters } from './HubCounters';
import { LatestFrames } from './LatestFrames';

import type { Locale } from '@/i18n/config';

export async function FanHub({ locale }: { locale: Locale }) {
  const { features } = await getSitePolicy();
  const uploadsEnabled = features.fanUploads;
  const requestHeaders = new Headers(await headers());
  const [catalog, counters, state, month, videos, map] = await Promise.all([
    getCatalog(locale, ['badges']),
    getFanHubCounters(),
    getBadgeState(requestHeaders, locale).catch((error: unknown) => {
      if (error instanceof AuthError && error.status === 401) return null;
      throw error;
    }),
    uploadsEnabled ? listFanOfMonth(locale) : null,
    uploadsEnabled ? runFanRead('list', { videos: 'true', locale }, requestHeaders) : null,
    getFanMap(requestHeaders).catch((error: unknown) => {
      logger.error({ err: error }, 'Fan map read failed');
      return null;
    }),
  ]);
  const t = createTranslator({ locale, messages: catalog, namespace: 'badges' });
  const catalogBadges = state?.badges ?? (await getBadgeCatalog(locale, requestHeaders));
  const earned = catalogBadges.filter((badge) => !badge.locked);
  const preview = (earned.length ? earned : catalogBadges.filter((badge) => !badge.secret)).slice(
    0,
    4,
  );
  const frames = (duplicate: boolean) =>
    videos?.items
      ?.slice(0, 5)
      .map((item) => (
        <FloatingReelCard
          key={item.id}
          duplicate={duplicate}
          title={item.caption || item.author.nickname}
          platform={`@${item.author.nickname}`}
          placeholder={t('videos')}
          href={`/${locale}/fans/videos/${item.id}`}
          imageSrc={item.posterUrl ?? item.imageUrl ?? undefined}
        />
      ));
  const monthlyFan = month?.items[0];
  const links = [
    { href: 'fans/leaderboard', icon: ChartNoAxesColumn, label: t('rating') },
    ...(features.contests && uploadsEnabled
      ? [{ href: 'fans/contests', icon: Trophy, label: t('contests') }]
      : []),
    ...(features.questions
      ? [{ href: 'questions', icon: MessageCircleQuestion, label: t('questions') }]
      : []),
    ...(features.polls ? [{ href: 'polls', icon: Vote, label: t('polls') }] : []),
    ...(uploadsEnabled
      ? [
          { href: 'fans/gallery', icon: Images, label: t('gallery') },
          { href: 'fans/videos', icon: Clapperboard, label: t('videos') },
          { href: 'fans/map', icon: MapPinned, label: t('map') },
          { href: 'fans/cam', icon: Video, label: t('record') },
        ]
      : []),
  ];
  return (
    <NextIntlClientProvider messages={{ badges: catalog.badges }}>
      <main className={styles.hub} id="main-content">
        <FanMap key={Number(map?.signedIn ?? -1)} initial={map} locale={locale} />
        <HubCounters initial={counters} locale={locale} uploads={uploadsEnabled} />
        <div className={styles.page}>
          <div className={styles.overview}>
            <section className={styles.rewards}>
              <h2>{t('teaser')}</h2>
              {state && (
                <p>
                  {t('awards', { current: earned.length, total: catalogBadges.length })} ·{' '}
                  {t('xp', { count: state.xp })}
                </p>
              )}
              {preview.length ? (
                <ul>
                  {preview.map((badge) => (
                    <li key={badge.id}>
                      <BadgeArt code={badge.code} rarity={badge.rarity} />
                      <span>{badge.title || t('unnamed')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t('empty')}</p>
              )}
              <NextLink
                className="pill-button pill-button--outline"
                href={`/${locale}/fans/badges`}
              >
                {t('allBadges')}
                <ArrowUpRight size={17} aria-hidden />
              </NextLink>
            </section>
            <nav aria-labelledby="club-links" className={styles.links}>
              <h2 id="club-links">{t('sections')}</h2>
              <ul>
                {links.map(({ href, icon: Icon, label }) => (
                  <li key={href}>
                    <NextLink href={`/${locale}/${href}`}>
                      <Icon size={20} aria-hidden />
                      {label}
                      <ArrowUpRight size={15} aria-hidden />
                    </NextLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          {state?.firstWeek && (
            <Checklist
              items={state.checklist.filter((item) => uploadsEnabled || item.key !== 'fanCam')}
            />
          )}
          {uploadsEnabled && <HomeFanPicks locale={locale} compact />}
          {monthlyFan && (
            <section className={styles.section}>
              <h2>{t('fanOfMonth')}</h2>
              <h3>
                {monthlyFan.profileHref ? (
                  <NextLink href={monthlyFan.profileHref}>@{monthlyFan.nickname}</NextLink>
                ) : (
                  `@${monthlyFan.nickname}`
                )}
              </h3>
              <p>{monthlyFan.note}</p>
              <NextLink href={`/${locale}/fans/of-the-month`}>
                {t('monthArchive')}
                <ArrowUpRight size={17} aria-hidden />
              </NextLink>
            </section>
          )}
          {uploadsEnabled &&
            (videos?.items?.length ? (
              <LatestFrames repeat={frames(true)}>{frames(false)}</LatestFrames>
            ) : (
              <section className={styles.section}>
                <h2>{t('latestVideos')}</h2>
                <p>{t('videoEmpty')}</p>
              </section>
            ))}
          {uploadsEnabled && (
            <ViewfinderCTA
              title={t('camTitle')}
              intro={t('camIntro')}
              cameraLabel={t('camera')}
              recordLabel={t('record')}
              closeLabel={t('close')}
              errorLabel={t('cameraError')}
              previewLabel={t('cameraPreview')}
              recLabel={t('rec')}
              href={`/${locale}/fans/cam`}
            />
          )}
        </div>
      </main>
    </NextIntlClientProvider>
  );
}
