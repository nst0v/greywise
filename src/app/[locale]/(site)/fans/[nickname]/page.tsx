import { headers } from 'next/headers';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import styles from '@/components/features/auth/auth.module.css';
import { PublicProfileDetails } from '@/components/features/auth/public-profile-details';
import { BadgeArt } from '@/components/features/badges/BadgeArt';
import { LevelAvatar, LevelProgress } from '@/components/features/badges/Level';
import { FansPage } from '@/components/features/fans/FansPage';
import { ReportButton, SafetyPreferenceButton } from '@/components/features/safety/tools';
import { SkeletonPage } from '@/components/features/SkeletonPage';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { BadgeChip } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { resolveRoute } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { getPublicProfile } from '@/modules/account/profile';
import { getSitePolicy } from '@/modules/settings/runtime';
import { skeletonMetadata } from '@/modules/skeleton/service';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; nickname: string }>;
}) {
  const { locale, nickname } = await params;
  if (!isLocale(locale)) notFound();
  if (nickname === 'mine')
    return {
      title: (await getCatalog(locale, ['fans'])).fans.mine,
      robots: { index: false, follow: false },
    };
  const route = resolveRoute(`/fans/${nickname}`, locale);
  return route && route !== 'fanProfile'
    ? skeletonMetadata({ locale, rest: ['fans', nickname] })
    : { title: nickname };
}

export default async function FanProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; nickname: string }>;
  searchParams: Promise<{ page?: string; city?: string; contest?: string; period?: string }>;
}) {
  const { locale, nickname } = await params;
  if (!isLocale(locale) || !isEnabled('fans')) notFound();
  setRequestLocale(locale);
  const route = resolveRoute(`/fans/${nickname}`, locale);
  if (
    [
      'gallery',
      'videos',
      'cam',
      'map',
      'contests',
      'mine',
      'of-the-month',
      'badges',
      'leaderboard',
    ].includes(nickname)
  )
    return <FansPage locale={locale} parts={[nickname]} query={await searchParams} />;
  if (route && route !== 'fanProfile') return <SkeletonPage locale={locale} route={route} />;
  const { page: rawPage } = await searchParams;
  const page = rawPage && /^\d{1,5}$/u.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const profile = await getPublicProfile(nickname, locale, page, new Headers(await headers()));
  if (!profile) notFound();
  const [messages, { features }] = await Promise.all([
    getCatalog(locale, ['auth', 'badges', 'fans', 'polls', 'forum']),
    getSitePolicy(),
  ]);
  const t = createTranslator({
    locale,
    messages,
    namespace: 'auth',
  });
  const badgeT = createTranslator({
    locale,
    messages,
    namespace: 'badges',
  });
  const memberSince = badgeT('memberSince', {
    date: new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
      new Date(profile.memberSince),
    ),
  });
  const memberNumber = badgeT('memberNumber', {
    number: String(profile.memberNumber).padStart(4, '0'),
  });
  const fanCardLabel = badgeT('fanCard');
  const fanCopy = messages.fans;
  const profileTarget = 'users';
  const stats = [
    [t('posts'), profile.stats.posts],
    [t('reactions'), profile.stats.reactions],
    [t('xp'), profile.stats.xp],
    [t('level'), profile.stats.level],
  ] as const;
  return (
    <main className={styles.page} id="main-content">
      <LevelAvatar
        name={profile.nickname}
        src={profile.avatarUrl ?? undefined}
        xp={profile.stats.xp}
      />
      <h1>{profile.nickname}</h1>
      <div className={styles.actions}>
        <NextIntlClientProvider
          messages={{ safety: messages.safety, forum: { close: messages.forum.close } }}
        >
          <ReportButton collection={profileTarget} id={profile.id} locale={locale} />
        </NextIntlClientProvider>
        <SafetyPreferenceButton kind="block" id={profile.id} locale={locale} />
      </div>
      <p>{memberSince}</p>
      {profile.memberNumber !== null && <p>{memberNumber}</p>}
      <LevelProgress xp={profile.stats.xp} t={badgeT} />
      <a
        className="pill-button pill-button--outline"
        href={`/${locale}/fans/card/${encodeURIComponent(profile.nickname)}`}
        download={`${profile.nickname}.png`}
      >
        {fanCardLabel}
      </a>
      <p>{profile.bio || t('emptyBio')}</p>
      {profile.city && <p>{profile.city}</p>}
      <PublicProfileDetails profile={profile} locale={locale} t={t} />
      <div className={styles.actions}>
        {profile.badges.map((badge) => (
          <BadgeChip key={badge.id}>
            <BadgeArt code={badge.code} />
            {badge.title}
          </BadgeChip>
        ))}
      </div>
      {!profile.hideActivity && (
        <dl className={styles.stats}>
          {stats.map(([label, count]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{new Intl.NumberFormat(locale).format(count)}</dd>
            </div>
          ))}
        </dl>
      )}
      {features.fanUploads && (
        <section className={styles.section} aria-labelledby="uploads-title">
          <h2 id="uploads-title">{t('uploadsTitle')}</h2>
          <NextLink className="pill-button pill-button--outline" href={`/${locale}/fans/mine`}>
            {fanCopy.mine}
          </NextLink>
          {profile.uploads.length ? (
            <div className={styles.uploads}>
              {profile.uploads.map((upload) => (
                <figure key={upload.id}>
                  {upload.url && (
                    <Image
                      src={upload.url}
                      width={512}
                      height={512}
                      alt={upload.caption}
                      unoptimized
                    />
                  )}
                  <figcaption>
                    {upload.editorPick && (
                      <BadgeChip tone="olive">{messages.polls.editorPick}</BadgeChip>
                    )}{' '}
                    <NextLink href={`/${locale}/fans/videos/${upload.id}`}>
                      {upload.caption || t('uploadsTitle')}
                    </NextLink>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p>{t('noUploads')}</p>
          )}
          <nav className={styles.actions} aria-label={t('uploadsTitle')}>
            {profile.page > 1 && (
              <NextLink className={styles.link} href={`?page=${profile.page - 1}`}>
                {t('previousPage')}
              </NextLink>
            )}
            {profile.page < profile.totalPages && (
              <NextLink className={styles.link} href={`?page=${profile.page + 1}`}>
                {t('nextPage')}
              </NextLink>
            )}
          </nav>
        </section>
      )}
    </main>
  );
}
