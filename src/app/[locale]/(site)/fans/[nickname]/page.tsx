import { headers } from 'next/headers';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { createTranslator } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

import styles from '@/components/features/auth/auth.module.css';
import { SkeletonPage } from '@/components/features/SkeletonPage';
import { Avatar, BadgeChip } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';
import { resolveRoute } from '@/config/routes';
import { isLocale } from '@/i18n/config';
import { getCatalog } from '@/i18n/messages';
import { getPublicProfile } from '@/modules/account/profile';
import { skeletonMetadata } from '@/modules/skeleton/service';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; nickname: string }>;
}) {
  const { locale, nickname } = await params;
  if (!isLocale(locale)) notFound();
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
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale, nickname } = await params;
  if (!isLocale(locale) || !isEnabled('fans')) notFound();
  setRequestLocale(locale);
  const route = resolveRoute(`/fans/${nickname}`, locale);
  if (route && route !== 'fanProfile') return <SkeletonPage locale={locale} route={route} />;
  const { page: rawPage } = await searchParams;
  const page = rawPage && /^\d{1,5}$/u.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const profile = await getPublicProfile(nickname, locale, page, new Headers(await headers()));
  if (!profile) notFound();
  const t = createTranslator({
    locale,
    messages: await getCatalog(locale, ['auth']),
    namespace: 'auth',
  });
  const stats = [
    [t('posts'), profile.stats.posts],
    [t('reactions'), profile.stats.reactions],
    [t('xp'), profile.stats.xp],
    [t('level'), profile.stats.level],
  ] as const;
  return (
    <main className={styles.page} id="main-content">
      <Avatar name={profile.nickname} src={profile.avatarUrl ?? undefined} />
      <h1>{profile.nickname}</h1>
      <p>{profile.bio || t('emptyBio')}</p>
      {profile.city && <p>{profile.city}</p>}
      <div className={styles.actions}>
        {profile.badges.map((badge) => (
          <BadgeChip key={badge.id}>{badge.title}</BadgeChip>
        ))}
      </div>
      <dl className={styles.stats}>
        {stats.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{new Intl.NumberFormat(locale).format(count)}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.section} aria-labelledby="uploads-title">
        <h2 id="uploads-title">{t('uploadsTitle')}</h2>
        {profile.uploads.length ? (
          <div className={styles.uploads}>
            {profile.uploads.map((upload) => (
              <figure key={upload.id}>
                {upload.url && (
                  <Image src={upload.url} width={512} height={512} alt={upload.caption} />
                )}
                <figcaption>{upload.caption}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p>{t('noUploads')}</p>
        )}
        <nav className={styles.actions} aria-label={t('uploadsTitle')}>
          {profile.page > 1 && (
            <a className={styles.link} href={`?page=${profile.page - 1}`}>
              {t('previousPage')}
            </a>
          )}
          {profile.page < profile.totalPages && (
            <a className={styles.link} href={`?page=${profile.page + 1}`}>
              {t('nextPage')}
            </a>
          )}
        </nav>
      </section>
    </main>
  );
}
