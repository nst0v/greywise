import { headers } from 'next/headers';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { createTranslator, NextIntlClientProvider } from 'next-intl';

import { BadgesPage, LeaderboardPage } from '@/components/features/badges/BadgePages';
import { FanHub } from '@/components/features/badges/FanHub';
import { ContentDiscussion } from '@/components/features/forum/ContentDiscussion';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { isEnabled } from '@/config/features';
import { getCatalog } from '@/i18n/messages';
import { listContests, listFanOfMonth } from '@/modules/fan-creations/contests';
import { cityUpcomingEvents, listFanCities } from '@/modules/fan-creations/map';
import { galleryPoint } from '@/modules/fan-map/atlas';
import { runFanRead } from '@/modules/fan-uploads/read';
import { contentCopy } from '@/modules/public-content/copy';

import { EventLocalTime } from '../content/ContentInteractions';
import { RichText } from '../content/RichText';

import { FanActions } from './FanActions';
import styles from './fans.module.css';
import { FanWall } from './FanWall';
import { fanStatus, fanErrors } from './labels';

import type { Locale } from '@/i18n/config';
import type { FanItem } from '@/modules/fan-uploads/client';

export async function FansPage({
  locale,
  parts,
  query = {},
}: {
  locale: Locale;
  parts: readonly string[];
  query?: { city?: string; contest?: string; page?: string; period?: string };
}) {
  if (!isEnabled('fans')) notFound();
  if (!parts.length) return <FanHub locale={locale} />;
  if (parts[0] === 'badges') return <BadgesPage locale={locale} />;
  const period = query.period === 'allTime' ? 'allTime' : 'weekly';
  if (parts[0] === 'leaderboard') return <LeaderboardPage locale={locale} period={period} />;
  if (!isEnabled('fanUploads')) notFound();
  const catalog = await getCatalog(locale, ['fans', 'fanCam', 'forum', 'polls']);
  const t = createTranslator({ locale, messages: catalog, namespace: 'fans' });
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      timeZoneName: 'short',
    }).format(new Date(date));
  const timezone = 'UTC';
  const fanCollection = 'fanUploads';
  const section = parts[0] ?? 'gallery';
  let content;
  if (section === 'of-the-month') {
    const result = await listFanOfMonth(
      locale,
      query.page && /^\d{1,5}$/u.test(query.page) ? Math.max(1, Number(query.page)) : 1,
    );
    content = (
      <main className={styles.page} id="main-content">
        <h1>{t('monthBadgeTitle')}</h1>
        {!result.items.length && <p>{t('empty')}</p>}
        {result.items.map((item) => (
          <article key={item.month} className={styles.contest}>
            <h2>{item.month}</h2>
            <p>
              {item.profileHref ? (
                <NextLink href={item.profileHref}>@{item.nickname}</NextLink>
              ) : (
                item.nickname
              )}
            </p>
            <p>{item.note}</p>
          </article>
        ))}
        <nav className={styles.actions}>
          {result.page > 1 && <NextLink href={`?page=${result.page - 1}`}>{t('back')}</NextLink>}
          {result.page < result.totalPages && (
            <NextLink href={`?page=${result.page + 1}`}>{t('next')}</NextLink>
          )}
        </nav>
      </main>
    );
  } else if (section === 'map') {
    const cities = await listFanCities(locale);
    const selected = cities.find((city) => city.id === query.city);
    const events = selected ? await cityUpcomingEvents(selected.id, locale) : [];
    content = (
      <main className={styles.page} id="main-content" data-fan-map="">
        <NextLink className={styles.backToClub} href={`/${locale}/fans`}>
          {t('viewerMap')}
        </NextLink>
        <h1>{t('map')}</h1>
        <p>{t('mapPrivacy')}</p>
        {!cities.length ? (
          <p>{t('empty')}</p>
        ) : (
          <div role="group" aria-label={t('map')}>
            <svg className={styles.map} viewBox="3270 398 1900 800" aria-hidden="true">
              <use href="/icons/world.svg#land" />
              {cities.map((city) => {
                const point = galleryPoint(city);
                return (
                  <NextLink
                    key={city.id}
                    href={`/${locale}/fans/gallery?city=${city.id}`}
                    tabIndex={-1}
                  >
                    <circle
                      cx={point.x * 7200}
                      cy={point.y * 3600}
                      r={city === selected ? 21 : 10}
                      data-current={city === selected}
                    >
                      <title>{city.name}</title>
                    </circle>
                  </NextLink>
                );
              })}
            </svg>
            {selected && (
              <section id="city" className={styles.city}>
                <h2>{selected.name}</h2>
                <h3>{t('cityEvents')}</h3>
                {events.map((event) => (
                  <p key={event.id}>
                    <NextLink href={`/${locale}/events/${event.slug}`}>{event.title}</NextLink>
                  </p>
                ))}
                {!events.length && <p>{t('empty')}</p>}
              </section>
            )}
            <ul className={styles.cities}>
              {cities.map((city) => (
                <li key={city.id}>
                  <NextLink
                    aria-current={city === selected ? 'location' : undefined}
                    href={`?city=${city.id}#city`}
                  >
                    <strong>{city.name}</strong>{' '}
                    <span>{t('fansCount', { count: city.fansCount })}</span>
                  </NextLink>
                  <NextLink href={`/${locale}/fans/gallery?city=${city.id}`}>
                    {t('gallery')}
                    <span className="sr-only"> {city.name}</span>
                  </NextLink>
                  <NextLink href={`/${locale}/fans/videos?city=${city.id}`}>
                    {t('videos')}
                    <span className="sr-only"> {city.name}</span>
                  </NextLink>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    );
  } else if (section === 'contests') {
    if (!isEnabled('contests')) notFound();
    const result = await listContests(
      locale,
      new Headers(await headers()),
      query.page && /^\d{1,5}$/u.test(query.page) ? Math.max(1, Number(query.page)) : 1,
      parts[1],
    );
    const items = parts[1]
      ? result.items.filter((item) => item.slug === parts[1] || String(item.id) === parts[1])
      : result.items;
    if (parts[1] && !items.length) notFound();
    content = (
      <main className={styles.page} id="main-content">
        <h1>{t('contests')}</h1>
        <p>{t('voteRule')}</p>
        {!items.length && <p>{t('noContests')}</p>}
        {items.map((contest) => (
          <article key={contest.id} className={styles.contest}>
            <h2>
              <NextLink href={`/${locale}/fans/contests/${contest.slug}`}>{contest.title}</NextLink>
            </h2>
            <p>{fanStatus(t)[contest.status]}</p>
            <h3>{t('rules')}</h3>
            <RichText value={contest.rules} locale={locale} copy={contentCopy(locale)} />
            {contest.prize && (
              <p>
                {t('prize')}: {contest.prize}
              </p>
            )}
            <dl>
              <dt>{t('submissions')}</dt>
              <dd>
                {formatDate(contest.startsAt)} — {formatDate(contest.endsAt)}
                <EventLocalTime
                  startsAt={contest.startsAt}
                  timezone={timezone}
                  locale={locale}
                  copy={contentCopy(locale)}
                />
                <EventLocalTime
                  startsAt={contest.endsAt}
                  timezone={timezone}
                  locale={locale}
                  copy={contentCopy(locale)}
                />
              </dd>
              {contest.votingEndsAt && (
                <>
                  <dt>{t('voting')}</dt>
                  <dd>
                    {formatDate(contest.votingEndsAt)}
                    <EventLocalTime
                      startsAt={contest.votingEndsAt}
                      timezone={timezone}
                      locale={locale}
                      copy={contentCopy(locale)}
                    />
                  </dd>
                </>
              )}
            </dl>
            <NextLink
              className="pill-button"
              href={`/${locale}/fans/gallery?contest=${contest.id}`}
            >
              {t('gallery')}
            </NextLink>
            {contest.winnerUploadId && (
              <p>
                <NextLink href={`/${locale}/fans/videos/${contest.winnerUploadId}`}>
                  {t('winner')}
                </NextLink>
              </p>
            )}
            {contest.artistComment && <blockquote>{contest.artistComment}</blockquote>}
          </article>
        ))}
        <nav className={styles.actions}>
          {result.page > 1 && <NextLink href={`?page=${result.page - 1}`}>{t('back')}</NextLink>}
          {result.page < result.totalPages && (
            <NextLink href={`?page=${result.page + 1}`}>{t('next')}</NextLink>
          )}
        </nav>
      </main>
    );
  } else if (section === 'videos' && parts[1]) {
    if (!/^\d+$/u.test(parts[1])) notFound();
    const result = await runFanRead(
      'detail',
      { id: Number(parts[1]) },
      new Headers(await headers()),
    ).catch(() => null);
    if (!result?.item) notFound();
    const item = result.item as FanItem;
    content = (
      <main className={`${styles.page} ${styles.detail}`} id="main-content">
        <h1>{item.caption || t('open')}</h1>
        <NextLink href={`/${locale}/fans/${item.author.nickname}`}>
          @{item.author.nickname}
        </NextLink>
        {item.videoUrl ? (
          <video
            src={item.videoUrl}
            poster={item.posterUrl ?? undefined}
            controls
            playsInline
            muted
            autoPlay
          />
        ) : item.imageUrl ? (
          <Image
            className={styles.image}
            src={item.imageUrl}
            alt={item.caption}
            width={800}
            height={800}
            unoptimized
          />
        ) : null}
        {item.externalUrl && (
          <a
            className="pill-button"
            href={item.externalUrl}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
          >
            {t('videos')}
          </a>
        )}
        {item.textBody && <p className={styles.quote}>{item.textBody}</p>}
        {item.owned && (
          <p>
            {fanStatus(t)[item.status]}
            {item.rejectedReason &&
              ` — ${fanErrors(t)[item.rejectedReason] ?? item.rejectedReason}`}
          </p>
        )}
        <FanActions item={item} locale={locale} />
        {item.status === 'approved' && (
          <ContentDiscussion collection={fanCollection} id={item.id} locale={locale} />
        )}
        {item.artistReplyUrl && (
          <section>
            <h2>{t('artistReply')}</h2>
            {/* Artist replies have no separately authored caption file. */}
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video src={item.artistReplyUrl} controls playsInline />
          </section>
        )}
      </main>
    );
  } else {
    const mode =
      section === 'cam'
        ? 'cam'
        : section === 'videos'
          ? 'videos'
          : section === 'mine'
            ? 'mine'
            : 'gallery';
    content = (
      <FanWall
        locale={locale}
        mode={mode}
        initialCity={query.city}
        initialContest={query.contest}
      />
    );
  }
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={{
        fans: catalog.fans,
        polls: catalog.polls,
        fanCam: catalog.fanCam,
        safety: catalog.safety,
        forum: catalog.forum,
      }}
    >
      {content}
    </NextIntlClientProvider>
  );
}
