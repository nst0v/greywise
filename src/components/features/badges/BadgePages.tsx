import { ArrowLeft } from 'lucide-react';
import { headers } from 'next/headers';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { getCatalog } from '@/i18n/messages';
import { AuthError } from '@/modules/auth/guards';
import { getBadgeCatalog, getBadgeState, getLeaderboard } from '@/modules/badges/read';

import awards from './awards.module.css';
import { BadgeCatalog } from './BadgeCatalog';
import styles from './badges.module.css';
import { LeaderboardPrivacy } from './LeaderboardPrivacy';
import { TicketForm } from './TicketForm';

import type { Locale } from '@/i18n/config';

export async function BadgesPage({ locale }: { locale: Locale }) {
  const requestHeaders = new Headers(await headers());
  const [catalog, state] = await Promise.all([
    getCatalog(locale, ['badges']),
    getBadgeState(requestHeaders, locale).catch((error: unknown) => {
      if (error instanceof AuthError && error.status === 401) return null;
      throw error;
    }),
  ]);
  const badges = state?.badges ?? (await getBadgeCatalog(locale, requestHeaders));
  const t = createTranslator({ locale, messages: catalog, namespace: 'badges' });
  return (
    <NextIntlClientProvider messages={{ badges: catalog.badges }}>
      <main className={`${styles.page} ${awards.page}`} id="main-content">
        <NextLink className={awards.back} href={`/${locale}/fans`}>
          <ArrowLeft size={17} aria-hidden />
          {t('hubTitle')}
        </NextLink>
        <header className={awards.heading}>
          <h1>{t('title')}</h1>
          {state && (
            <a href="#showcase">
              {t('awards', {
                current: badges.filter((badge) => !badge.locked).length,
                total: badges.length,
              })}
            </a>
          )}
        </header>
        <BadgeCatalog key={state?.pinned.join()} badges={badges} state={state} />
        {state && <TicketForm />}
      </main>
    </NextIntlClientProvider>
  );
}
export async function LeaderboardPage({
  locale,
  period = 'weekly',
}: {
  locale: Locale;
  period?: 'weekly' | 'allTime';
}) {
  const requestHeaders = new Headers(await headers());
  const [catalog, rows, state] = await Promise.all([
    getCatalog(locale, ['badges']),
    getLeaderboard(locale, period),
    getBadgeState(requestHeaders, locale).catch((error: unknown) => {
      if (error instanceof AuthError && error.status === 401) return null;
      throw error;
    }),
  ]);
  const t = createTranslator({ locale, messages: catalog, namespace: 'badges' });
  return (
    <NextIntlClientProvider messages={{ badges: catalog.badges }}>
      <main className={styles.page} id="main-content">
        <h1>{t('leaderboard')}</h1>
        {state && <LeaderboardPrivacy optOut={state.leaderboardOptOut} />}
        <nav className={`segmented-control ${styles.period}`}>
          <NextLink href="?period=weekly" aria-current={period === 'weekly' ? 'page' : undefined}>
            {t('weekly')}
          </NextLink>
          <NextLink href="?period=allTime" aria-current={period === 'allTime' ? 'page' : undefined}>
            {t('allTime')}
          </NextLink>
        </nav>
        {!rows.length && <p>{t('leaderboardEmpty')}</p>}
        <ol className={styles.list}>
          {rows.map((row) => (
            <li key={row.rank}>
              <span>{row.rank}</span>
              <strong>
                {row.href ? (
                  <NextLink href={row.href}>@{row.nickname}</NextLink>
                ) : (
                  `@${row.nickname}`
                )}
              </strong>
              <span>{t('xp', { count: row.xp })}</span>
            </li>
          ))}
        </ol>
        <NextLink href={`/${locale}/fans/badges`}>{t('privacy')}</NextLink>
      </main>
    </NextIntlClientProvider>
  );
}
