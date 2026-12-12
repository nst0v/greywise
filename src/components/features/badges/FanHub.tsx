import { headers } from 'next/headers';
import NextLink from 'next/link';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { FloatingReelCard, ViewfinderCTA } from '@/components/brand';
import { HomeFanPicks } from '@/components/features/polls/HomePanels';
import { getCatalog } from '@/i18n/messages';
import { AuthError } from '@/modules/auth/guards';
import { getBadgeState, getFanHubCounters } from '@/modules/badges/read';
import { listFanOfMonth } from '@/modules/fan-creations/contests';
import { runFanRead } from '@/modules/fan-uploads/read';
import { getSitePolicy } from '@/modules/settings/runtime';

import styles from './badges.module.css';
import { Checklist } from './Checklist';
import { HubCounters } from './HubCounters';
import { badgeLabels } from './labels';
import { LatestFrames } from './LatestFrames';

import type { Locale } from '@/i18n/config';

export async function FanHub({ locale }: { locale: Locale }) {
  const { features } = await getSitePolicy();
  const uploadsEnabled = features.fanUploads;
  const requestHeaders = new Headers(await headers());
  const [catalog, counters, state, month, videos] = await Promise.all([
    getCatalog(locale, ['badges', 'polls']),
    getFanHubCounters(),
    getBadgeState(requestHeaders, locale).catch((error: unknown) => {
      if (error instanceof AuthError && error.status === 401) return null;
      throw error;
    }),
    uploadsEnabled ? listFanOfMonth(locale) : null,
    uploadsEnabled ? runFanRead('list', { videos: 'true', locale }, requestHeaders) : null,
  ]);
  const t = createTranslator({ locale, messages: catalog, namespace: 'badges' });
  const participate = createTranslator({ locale, messages: catalog, namespace: 'polls' });
  const questionsLink = features.questions ? participate('questions') : null;
  const pollsLink = features.polls ? participate('title') : null;
  const labels = badgeLabels(t);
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
  const tabs = [
    ...(uploadsEnabled
      ? ([
          { key: 'videos', path: 'videos' },
          { key: 'gallery', path: 'gallery' },
        ] as const)
      : []),
    ...(features.contests && uploadsEnabled
      ? [{ key: 'contests', path: 'contests' } as const]
      : []),
    { key: 'leaderboard', path: 'leaderboard' },
    ...(uploadsEnabled ? [{ key: 'map', path: 'map' } as const] : []),
  ] as const;
  return (
    <NextIntlClientProvider messages={{ badges: catalog.badges }}>
      <div className={styles.hubWidth}>
        <main className={styles.page} id="main-content">
          <h1>{t('hubTitle')}</h1>
          <p>{t('hubIntro')}</p>
          <HubCounters initial={counters} locale={locale} />
          <nav className={styles.tabs}>
            {questionsLink && (
              <NextLink prefetch={false} href={`/${locale}/questions`}>
                {questionsLink}
              </NextLink>
            )}
            {pollsLink && (
              <NextLink prefetch={false} href={`/${locale}/polls`}>
                {pollsLink}
              </NextLink>
            )}
            {tabs.map((tab) => (
              <NextLink key={tab.path} href={`/${locale}/fans/${tab.path}`}>
                {labels[tab.key]}
              </NextLink>
            ))}
          </nav>
          {state?.firstWeek && <Checklist items={state.checklist} />}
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
              <NextLink href={`/${locale}/fans/of-the-month`}>{t('fanOfMonth')}</NextLink>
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
          <section className={styles.section}>
            <h2>{t('teaser')}</h2>
            <NextLink className="pill-button pill-button--outline" href={`/${locale}/fans/badges`}>
              {t('allBadges')}
            </NextLink>
          </section>
        </main>
      </div>
    </NextIntlClientProvider>
  );
}
