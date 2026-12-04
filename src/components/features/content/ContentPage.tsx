import NextLink from 'next/link';
import { notFound } from 'next/navigation';

import {
  ChatFAQ,
  CourseCard,
  EpisodeCard,
  EpisodeCarousel,
  EventCard,
  FilmStrip,
  FloatingReelCard,
  PostCard,
  ReelsField,
  SectionShell,
  StatsRow,
  Annotation,
  ViewfinderCTA,
} from '@/components/brand';
import { ContentDiscussion } from '@/components/features/forum/ContentDiscussion';
import { PlayTracksButton } from '@/components/features/player/PlayTracksButton';
import { ArtistImage } from '@/components/ui/media';
import { getFavoriteIds, hasHeartReaction, isGoing } from '@/modules/content-actions/state';
import { contentCopy } from '@/modules/public-content/copy';
import { eventGoogleUrl, tableOfContents } from '@/modules/public-content/editorial';
import { contentSectionLabel, musicPlatformLabel } from '@/modules/public-content/labels';
import { publicImage, record, text } from '@/modules/public-content/sanitize';
import {
  contentViewer,
  getContentDetail,
  getContentList,
  getGalleryItems,
} from '@/modules/public-content/service';
import { contentJsonLd } from '@/modules/seo/content';
import { pageJsonLd } from '@/modules/seo/metadata';

import { EventLocalTime, ShareButton, StoredInterests } from './ContentInteractions';
import { CoursePlans } from './CoursePlans';
import { EventsCalendar } from './EventsCalendar';
import { Gallery } from './Gallery';
import { MutationButton } from './MutationButton';
import { PageBlocks } from './PageBlocks';
import { RichText } from './RichText';
import { VideoPlayer } from './VideoPlayer';
import { VipLock } from './VipLock';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type {
  ContentList,
  ContentQuery,
  ContentRoute,
  PublicContent,
} from '@/modules/public-content/types';
import type { ReactNode } from 'react';
import '@/styles/content.css';

export type ContentSearchParams = Record<string, string | string[] | undefined>;
const artistName = 'greywiese';
const lockedState = (gate: string) => (gate === 'teaser' ? 'teaser' : 'upsell');
const courseStatusLabel = (copy: ContentCopy, status: string) =>
  status === 'soldOut' ? copy.soldOut : status === 'comingSoon' ? copy.comingSoon : copy.available;
const scalar = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;
export function contentQuery(params: ContentSearchParams): ContentQuery {
  const raw = scalar(params.page);
  return {
    page: raw && /^\d+$/u.test(raw) ? Math.max(1, Math.min(10000, Number(raw))) : 1,
    q: scalar(params.q)?.slice(0, 100),
    category: scalar(params.category),
    tag: scalar(params.tag),
    city: scalar(params.city),
    past: scalar(params.tab) === 'past',
  };
}
function Pagination({
  list,
  locale,
  pathname,
  params,
  copy,
}: {
  list: ContentList;
  locale: Locale;
  pathname: string;
  params: ContentSearchParams;
  copy: ContentCopy;
}) {
  const link = (page: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string' && key !== 'page') query.set(key, value);
    }
    query.set('page', String(page));
    return `/${locale}${pathname}?${query}`;
  };
  return list.totalPages > 1 ? (
    <nav className="content-pagination" aria-label={copy.page}>
      {list.page > 1 ? (
        <NextLink className="pill-button pill-button--outline" href={link(list.page - 1)}>
          {copy.previous}
        </NextLink>
      ) : null}
      <span>{`${list.page} / ${list.totalPages}`}</span>
      {list.hasNextPage ? (
        <NextLink className="pill-button pill-button--outline" href={link(list.page + 1)}>
          {copy.next}
        </NextLink>
      ) : null}
    </nav>
  ) : null;
}
export function ContentCards({
  docs,
  locale,
  copy,
}: {
  docs: PublicContent[];
  locale: Locale;
  copy: ContentCopy;
}) {
  return (
    <div
      className={`content-grid ${docs[0]?.collection === 'posts' ? 'content-grid--editorial' : ''}`}
    >
      {docs.map((doc, index) => {
        const common = {
          title: doc.title,
          description: doc.description,
          href: `/${locale}${doc.pathname}`,
          actionLabel: copy.read,
          imageSrc: doc.cover?.src,
          imageLabel: doc.cover?.alt || undefined,
          meta: doc.category?.title,
        };
        return doc.collection === 'posts' ? (
          <PostCard key={doc.id} {...common} />
        ) : doc.collection === 'courses' ? (
          <CourseCard
            key={doc.id}
            {...common}
            meta={doc.status ? courseStatusLabel(copy, doc.status) : undefined}
          />
        ) : doc.collection === 'events' ? (
          <EventCard
            key={doc.id}
            {...common}
            dateTime={doc.startsAt}
            date={doc.startsAt ? formatDate(doc.startsAt, locale, doc.timezone) : undefined}
          />
        ) : (
          <article key={doc.id} className="content-grid__item">
            {doc.cover ? (
              <ArtistImage
                {...doc.cover}
                placeholderLabel={doc.title}
                aspect={doc.collection === 'videos' ? '16:9' : '1:1'}
                priority={index === 0}
              />
            ) : null}
            <h2>
              <NextLink href={`/${locale}${doc.pathname}`}>{doc.title}</NextLink>
            </h2>
            {doc.releaseDate ? (
              <time dateTime={doc.releaseDate}>{formatDate(doc.releaseDate, locale)}</time>
            ) : null}
            {doc.description ? <p>{doc.description}</p> : null}
            <NextLink
              className="pill-button pill-button--outline"
              href={`/${locale}${doc.pathname}`}
            >
              {copy.read}
            </NextLink>
          </article>
        );
      })}
    </div>
  );
}
function formatDate(value: string, locale: Locale, timezone = 'UTC') {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    ...(timezone === 'UTC' ? {} : { timeStyle: 'short' }),
    timeZone: timezone,
  }).format(new Date(value));
}
function JsonLd({ doc }: { doc: PublicContent }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: contentJsonLd(doc) }} />
  );
}
export async function ContentRoutePage({
  locale,
  route,
  query = {},
}: {
  locale: Locale;
  route: ContentRoute;
  query?: ContentSearchParams;
}) {
  const copy = contentCopy(locale);
  const filters = { ...contentQuery(query), ...route.query };
  if (!route.slug) {
    const list = await getContentList(route.collection, locale, filters);
    const base =
      route.collection === 'albums'
        ? '/music'
        : route.collection === 'videos'
          ? '/watch'
          : route.collection === 'events'
            ? '/events'
            : route.collection === 'posts'
              ? '/journal'
              : route.collection === 'news'
                ? '/news'
                : route.collection === 'courses'
                  ? '/courses'
                  : '/fans/gallery';
    const categories = route.collection === 'posts' ? await getCategories(locale) : [];
    const listPath = route.query?.category
      ? `${base}/category/${encodeURIComponent(route.query.category)}`
      : route.query?.tag
        ? `${base}/tag/${encodeURIComponent(route.query.tag)}`
        : base;
    const collectionTitle = contentSectionLabel(copy, route.collection);
    const calendar = scalar(query.view) === 'calendar';
    return (
      <main id="main-content" className="public-content">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: pageJsonLd({
              locale,
              pathname: listPath,
              title: collectionTitle,
              description: collectionTitle,
              schema: 'CollectionPage',
            }),
          }}
        />
        <SectionShell title={collectionTitle} headingLevel={1}>
          {route.collection === 'posts' ? (
            <>
              <form className="content-search" role="search">
                <label>
                  {copy.search}
                  <input name="q" type="search" defaultValue={filters.q} maxLength={100} />
                </label>
                <button className="pill-button pill-button--ink" type="submit">
                  {copy.searchButton}
                </button>
              </form>
              <nav className="content-chips" aria-label={copy.categories}>
                <NextLink className="pill-button pill-button--outline" href={`/${locale}/journal`}>
                  {copy.all}
                </NextLink>
                {categories.map((category) => (
                  <NextLink
                    className="pill-button pill-button--outline"
                    key={category.id}
                    href={`/${locale}/journal/category/${encodeURIComponent(category.slug)}`}
                  >
                    {category.title}
                  </NextLink>
                ))}
              </nav>
            </>
          ) : null}
          {route.collection === 'events' ? (
            <div className="content-event-filters">
              <nav className="content-chips" aria-label={copy.sections.events}>
                <NextLink
                  href={`/${locale}/events?tab=upcoming`}
                  className="pill-button pill-button--outline"
                  aria-current={!filters.past ? 'page' : undefined}
                >
                  {copy.upcoming}
                </NextLink>
                <NextLink
                  href={`/${locale}/events?tab=past`}
                  className="pill-button pill-button--outline"
                  aria-current={filters.past ? 'page' : undefined}
                >
                  {copy.past}
                </NextLink>
                <NextLink
                  className="pill-button pill-button--outline"
                  href={`/${locale}/events?tab=${filters.past ? 'past' : 'upcoming'}&view=${calendar ? 'list' : 'calendar'}`}
                >
                  {calendar ? copy.list : copy.calendar}
                </NextLink>
              </nav>
              <form>
                <input type="hidden" name="tab" value={filters.past ? 'past' : 'upcoming'} />
                <label>
                  {copy.city}
                  <input name="city" defaultValue={filters.city} maxLength={120} />
                </label>
                <button type="submit" className="pill-button pill-button--outline">
                  {copy.searchButton}
                </button>
              </form>
            </div>
          ) : null}
          {list.docs.length ? (
            calendar && route.collection === 'events' ? (
              <EventsCalendar events={list.docs} locale={locale} />
            ) : (
              <ContentCards docs={list.docs} locale={locale} copy={copy} />
            )
          ) : (
            <p className="content-empty">{copy.empty}</p>
          )}
          <Pagination list={list} locale={locale} pathname={listPath} params={query} copy={copy} />
          {route.collection === 'posts' ? (
            <a className="text-button" href={`/${locale}/journal/rss.xml`}>
              {'RSS'}
            </a>
          ) : null}
        </SectionShell>
      </main>
    );
  }
  const doc = await getContentDetail(route.collection, route.slug, locale);
  if (!doc) notFound();
  if (route.collection === 'tracks' && doc.album?.slug !== route.album) notFound();
  if (route.episode !== undefined) {
    const episode = doc.episodes.find((item) => item.number === route.episode);
    if (!episode) notFound();
    return (
      <main id="main-content" className="public-content">
        <SectionShell title={episode.title} headingLevel={1}>
          {episode.body ? (
            <RichText value={episode.body} locale={locale} copy={copy} />
          ) : (
            <aside className="content-callout surface-peach">
              <p>{copy.lessonLocked}</p>
              <NextLink
                className="pill-button pill-button--ink"
                href={`/${locale}/auth/login?returnTo=${encodeURIComponent(`/${locale}/learn/${doc.slug}/${episode.number}`)}`}
              >
                {copy.lessonSignIn}
              </NextLink>
            </aside>
          )}
        </SectionShell>
      </main>
    );
  }
  if (doc.collection === 'courses')
    return (
      <main id="main-content" className="public-content">
        <JsonLd doc={doc} />
        <CoursePage doc={doc} locale={locale} copy={copy} />
      </main>
    );
  const unlocked = doc.gate === 'open' || doc.gate === 'granted';
  let content: ReactNode;
  if (doc.collection === 'albums') {
    const tracks = await getContentList('tracks', locale, { album: doc.id, page: filters.page });
    content = (
      <>
        <nav aria-label={copy.platforms} className="content-chips">
          {doc.links.map((link) => (
            <a
              className="pill-button pill-button--outline"
              href={link.href}
              key={link.label}
              target="_blank"
              rel="noopener noreferrer"
            >
              {musicPlatformLabel(copy, link.label)}
            </a>
          ))}
        </nav>
        {unlocked ? (
          <PlayTracksButton
            tracks={tracks.docs
              .filter((track) => track.gate === 'open' || track.gate === 'granted')
              .map((track) => queueTrack(track, doc))}
          >
            {copy.listen}
          </PlayTracksButton>
        ) : null}
        <h2>{copy.tracks}</h2>
        <ol className="content-tracklist">
          {tracks.docs.map((track) => (
            <li key={track.id}>
              <NextLink href={`/${locale}${track.pathname}`}>{track.title}</NextLink>
              {track.duration ? (
                <span>{`${Math.floor(track.duration / 60)}:${String(track.duration % 60).padStart(2, '0')}`}</span>
              ) : null}
              {unlocked && (track.gate === 'open' || track.gate === 'granted') ? (
                <PlayTracksButton tracks={[queueTrack(track, doc)]}>{copy.listen}</PlayTracksButton>
              ) : null}
            </li>
          ))}
        </ol>
        <Pagination
          list={tracks}
          locale={locale}
          pathname={doc.pathname}
          params={query}
          copy={copy}
        />
      </>
    );
  } else if (doc.collection === 'tracks')
    content = (
      <>
        {unlocked ? (
          <>
            <PlayTracksButton tracks={[queueTrack(doc)]}>{copy.listen}</PlayTracksButton>
            <h2>{copy.lyrics}</h2>
            <RichText value={doc.lyrics} locale={locale} copy={copy} />
          </>
        ) : null}
      </>
    );
  else if (doc.collection === 'videos')
    content = unlocked ? (
      <>
        <VideoPlayer
          video={{
            id: doc.id,
            title: doc.title,
            provider: doc.provider,
            externalId: doc.externalId,
            cover: doc.cover,
            chapters: doc.chapters,
          }}
          copy={copy}
        />
        {doc.transcript ? <RichText value={doc.transcript} locale={locale} copy={copy} /> : null}
        <MutationButton
          kind="discuss"
          collection={doc.collection}
          id={doc.id}
          locale={locale}
          label={copy.discuss}
          copy={copy}
        />
      </>
    ) : null;
  else if (doc.collection === 'galleryAlbums') {
    const items = await getGalleryItems(doc.id, locale, filters.page, doc.minLevel);
    const favoriteIds = await getFavoriteIds(
      await contentViewer(),
      items.docs.map((item) => item.id),
    );
    content = (
      <>
        <Gallery
          favoriteIds={favoriteIds}
          items={items.docs.map((item) => ({
            id: item.id,
            title: item.title,
            gate: item.gate,
            blurhash: item.blurhash,
          }))}
          locale={locale}
          copy={copy}
          locks={items.docs.map((item) =>
            item.gate === 'teaser' || item.gate === 'upsell' ? (
              <VipLock key={item.id} state={item.gate} minLevel={item.minLevel} locale={locale} />
            ) : null,
          )}
        />
        <Pagination
          list={items}
          locale={locale}
          pathname={doc.pathname}
          params={query}
          copy={copy}
        />
      </>
    );
  } else if (doc.collection === 'events')
    content = unlocked ? <EventPage doc={doc} locale={locale} copy={copy} /> : null;
  else content = unlocked ? <EditorialPage doc={doc} locale={locale} copy={copy} /> : null;
  return (
    <main id="main-content" className="public-content">
      <JsonLd doc={doc} />
      <article className={`content-detail content-detail--${doc.collection}`}>
        <header className="content-detail__header">
          <p className="brand-overline">
            {doc.category?.title || contentSectionLabel(copy, doc.collection)}
          </p>
          <h1 className="brand-title">{doc.title}</h1>
          {doc.subtitle ? <p className="content-subtitle">{doc.subtitle}</p> : null}
          {doc.description ? <p className="section-intro">{doc.description}</p> : null}
          {doc.readingTime ? <p>{`${doc.readingTime} ${copy.minutes}`}</p> : null}
          {doc.publishedAt ? (
            <time dateTime={doc.publishedAt}>{formatDate(doc.publishedAt, locale)}</time>
          ) : null}
          {doc.cover ? (
            <ArtistImage
              {...doc.cover}
              placeholderLabel={doc.title}
              aspect={doc.collection === 'albums' ? '1:1' : '16:9'}
              priority
            />
          ) : null}
        </header>
        {!unlocked && doc.collection !== 'galleryAlbums' ? (
          <VipLock state={lockedState(doc.gate)} locale={locale} minLevel={doc.minLevel} />
        ) : null}
        {content}
        {unlocked ? (
          <ContentDiscussion collection={doc.collection} id={doc.id} locale={locale} />
        ) : null}
      </article>
    </main>
  );
}
function queueTrack(track: PublicContent, album?: PublicContent) {
  return {
    id: track.id,
    title: track.title,
    artist: 'greywiese',
    album: album?.title ?? track.album?.title,
    artwork: album?.cover?.src ?? track.cover?.src,
    duration: track.duration,
    lyricsHref: `/${track.locale}${track.pathname}`,
  };
}
async function getCategories(locale: Locale) {
  const viewer = await contentViewer();
  const result = await viewer.payload.find({
    collection: 'postCategories',
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    limit: 100,
    depth: 0,
    sort: 'title',
    select: { title: true, slug: true },
  });
  return result.docs.map((category) => ({
    id: category.id,
    title: category.title,
    slug: category.slug,
  }));
}
async function EditorialPage({
  doc,
  locale,
  copy,
}: {
  doc: PublicContent;
  locale: Locale;
  copy: ContentCopy;
}) {
  const viewer = await contentViewer();
  const reacted =
    doc.collection === 'posts' || doc.collection === 'news'
      ? await hasHeartReaction(viewer, doc.collection, doc.id)
      : false;
  const toc = tableOfContents(doc.body);
  const related =
    doc.collection === 'posts'
      ? await getContentList('posts', locale, {
          category: doc.category?.slug,
          tag: doc.category ? undefined : doc.tags[0],
        })
      : null;
  return (
    <>
      {toc.length ? (
        <nav className="content-toc" aria-label={copy.contents}>
          <h2>{copy.contents}</h2>
          <ol>
            {toc.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`}>{item.title}</a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <RichText value={doc.body} locale={locale} copy={copy} />
      <div className="content-actions">
        <MutationButton
          kind="reaction"
          initialActive={reacted}
          collection={doc.collection}
          id={doc.id}
          locale={locale}
          label={copy.reaction}
          copy={copy}
        />
        <MutationButton
          kind="discuss"
          collection={doc.collection}
          id={doc.id}
          locale={locale}
          label={copy.discuss}
          copy={copy}
        />
      </div>
      {doc.tags.length ? (
        <nav className="content-chips" aria-label={copy.related}>
          {doc.tags.map((tag) => (
            <NextLink key={tag} href={`/${locale}/journal/tag/${encodeURIComponent(tag)}`}>
              {tag}
            </NextLink>
          ))}
        </nav>
      ) : null}
      {related?.docs.some((item) => item.id !== doc.id) ? (
        <section className="content-related">
          <h2>{copy.related}</h2>
          <ContentCards
            docs={related.docs.filter((item) => item.id !== doc.id).slice(0, 3)}
            locale={locale}
            copy={copy}
          />
        </section>
      ) : null}
    </>
  );
}
async function EventPage({
  doc,
  locale,
  copy,
}: {
  doc: PublicContent;
  locale: Locale;
  copy: ContentCopy;
}) {
  const viewer = await contentViewer();
  const going = await isGoing(viewer, doc.id);
  const reports = await viewer.payload.find({
    collection: 'fanUploads',
    locale,
    overrideAccess: false,
    user: viewer.user,
    depth: 1,
    limit: 12,
    where: { and: [{ linkedEvent: { equals: doc.id } }, { status: { equals: 'approved' } }] },
    select: { caption: true, media: true, poster: true },
  });
  const attendees = await viewer.payload.find({
    collection: 'eventAttendance',
    overrideAccess: true,
    depth: 2,
    limit: 8,
    where: {
      and: [
        { event: { equals: doc.id } },
        { type: { equals: 'going' } },
        { 'user.privacy.publicProfile': { equals: true } },
        { 'user.deletedAt': { exists: false } },
        { 'user.bannedAt': { exists: false } },
      ],
    },
    select: { user: true },
  });
  const google = eventGoogleUrl(doc);
  return (
    <>
      {doc.startsAt ? (
        <>
          <p>{copy.eventTime}</p>
          <time dateTime={doc.startsAt}>{formatDate(doc.startsAt, locale, doc.timezone)}</time>
          <p>{doc.timezone}</p>
          <EventLocalTime
            startsAt={doc.startsAt}
            timezone={doc.timezone ?? 'UTC'}
            locale={locale}
            copy={copy}
          />
        </>
      ) : null}
      <p>{[doc.venue, doc.city].filter(Boolean).join(', ')}</p>
      <div className="content-chips">
        {doc.mapUrl ? (
          <a
            className="pill-button pill-button--outline"
            href={doc.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.map}
          </a>
        ) : null}
        {doc.ticketUrl && doc.status !== 'canceled' ? (
          <a
            className="pill-button pill-button--ink"
            href={doc.ticketUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.tickets}
          </a>
        ) : null}
        <a
          className="pill-button pill-button--outline"
          href={`/api/content/calendar/${doc.id}?locale=${locale}`}
        >
          {copy.ics}
        </a>
        {google ? (
          <a
            className="pill-button pill-button--outline"
            href={google}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.google}
          </a>
        ) : null}
        <ShareButton title={doc.title} copy={copy} />
      </div>
      <div className="content-attendees">
        {attendees.docs.map((attendance) => {
          const user = record(attendance.user);
          const image = publicImage(user.avatar);
          return image ? (
            <NextLink
              key={attendance.id}
              href={`/${locale}/fans/${encodeURIComponent(text(user.nickname))}`}
            >
              <ArtistImage {...image} placeholderLabel={text(user.nickname)} aspect="1:1" />
            </NextLink>
          ) : null;
        })}
        <p>{`${doc.goingCount ?? 0} ${copy.goingCount}`}</p>
      </div>
      <MutationButton
        kind="attendance"
        initialActive={going}
        collection={doc.collection}
        id={doc.id}
        locale={locale}
        label={copy.going}
        copy={copy}
        initialCount={doc.goingCount}
      />
      <MutationButton
        kind="discuss"
        collection={doc.collection}
        id={doc.id}
        locale={locale}
        label={copy.discuss}
        copy={copy}
      />
      <RichText value={doc.body} locale={locale} copy={copy} />
      {reports.docs.length ? (
        <section>
          <h2>{copy.reports}</h2>
          <FilmStrip
            label={copy.reports}
            items={reports.docs.flatMap((report) => {
              const image = publicImage(report.poster ?? report.media);
              return image
                ? [{ src: image.src, caption: report.caption ?? '', placeholder: image.alt }]
                : [];
            })}
          />
        </section>
      ) : null}
    </>
  );
}
async function CoursePage({
  doc,
  locale,
  copy,
}: {
  doc: PublicContent;
  locale: Locale;
  copy: ContentCopy;
}) {
  const unlocked = doc.gate === 'open' || doc.gate === 'granted';
  if (!unlocked)
    return (
      <SectionShell title={doc.title} headingLevel={1}>
        <VipLock locale={locale} state={lockedState(doc.gate)} minLevel={doc.minLevel} />
      </SectionShell>
    );
  const available = doc.status === 'available';
  const courseHero = (
    <section className="section-shell portal-hero surface-paper">
      <div className="section-shell__inner">
        <p className="brand-overline">{copy.sections.courses}</p>
        <h1 className="brand-title">{doc.title}</h1>
        <p className="section-intro">{doc.description}</p>
        {doc.durationLabel ? <Annotation>{doc.durationLabel}</Annotation> : null}
        {doc.reels.length ? (
          <ReelsField label={copy.latest}>
            {doc.reels.map((reel, index) => (
              <FloatingReelCard
                key={index}
                title={reel.title}
                platform={reel.platform}
                placeholder={reel.title}
                href={reel.url}
                imageSrc={reel.poster?.src}
              />
            ))}
          </ReelsField>
        ) : null}
        <a className="pill-button pill-button--ink" href="#course-plans">
          {available ? copy.checkout : doc.status === 'soldOut' ? copy.soldOut : copy.comingSoon}
        </a>
      </div>
    </section>
  );
  return (
    <>
      {doc.layout.length ? (
        <PageBlocks blocks={doc.layout} locale={locale} course={doc} />
      ) : (
        <>
          {courseHero}
          <SectionShell title={copy.manifesto} surface="olive">
            <RichText value={doc.body} locale={locale} copy={copy} />
          </SectionShell>
          {doc.audience.length ? (
            <SectionShell title={copy.audience} surface="ink">
              <StoredInterests items={doc.audience} title={copy.audience} copy={copy} />
            </SectionShell>
          ) : null}
          <SectionShell title={copy.program}>
            <StatsRow items={doc.stats} />
            <FilmStrip
              label={copy.program}
              items={doc.episodes.flatMap((episode) =>
                episode.cover
                  ? [
                      {
                        src: episode.cover.src,
                        caption: episode.title,
                        placeholder: episode.cover.alt,
                      },
                    ]
                  : [],
              )}
            />
            <EpisodeCarousel
              label={copy.program}
              nextLabel={copy.next}
              previousLabel={copy.previous}
              progressLabel={copy.page}
            >
              {doc.episodes.map((episode) => (
                <EpisodeCard
                  key={episode.number}
                  title={episode.title}
                  summary={episode.summary}
                  date={
                    episode.releaseDate
                      ? formatDate(episode.releaseDate, locale)
                      : String(episode.number)
                  }
                  dateTime={episode.releaseDate}
                  imageSrc={episode.cover?.src}
                  imageLabel={episode.cover?.alt ?? episode.title}
                  href={`/${locale}/learn/${encodeURIComponent(doc.slug)}/${episode.number}`}
                  actionLabel={copy.read}
                />
              ))}
            </EpisodeCarousel>
          </SectionShell>
          {doc.outcomes.length ? (
            <SectionShell title={copy.outcomes} surface="peach">
              <ul className="content-columns">
                {doc.outcomes.map((outcome) => (
                  <li key={outcome}>{outcome}</li>
                ))}
              </ul>
            </SectionShell>
          ) : null}
        </>
      )}
      {!doc.layout.some((block) => record(block).blockType === 'plans') ? (
        <CoursePlans doc={doc} locale={locale} />
      ) : null}
      <SectionShell title={copy.faq}>
        <ChatFAQ
          title={copy.faq}
          questions={doc.faqs}
          artistName={artistName}
          onlineLabel={copy.faqOffline}
          placeholder={copy.question}
          sendLabel={copy.send}
          supportHref={`/${locale}/community`}
          unavailableLabel={copy.faqUnavailable}
        />
      </SectionShell>
      <ViewfinderCTA
        title={copy.viewfinder}
        intro={doc.title}
        cameraLabel={copy.camera}
        recordLabel={copy.record}
        closeLabel={copy.close}
        errorLabel={copy.cameraError}
        previewLabel={copy.cameraPreview}
        recLabel={copy.rec}
        href={`/${locale}/fans/cam`}
      />
      <a className="pill-button pill-button--ink content-sticky-cta" href="#course-plans">
        {available ? copy.checkout : copy.waitlist}
      </a>
    </>
  );
}
