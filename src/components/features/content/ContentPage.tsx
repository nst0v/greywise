import Form from 'next/form';
import { notFound, redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import {
  EpisodeCard,
  EpisodeCarousel,
  FilmStrip,
  FloatingReelCard,
  ReelsField,
  SectionShell,
  StatsRow,
  Annotation,
  ViewfinderCTA,
} from '@/components/brand';
import { ArchiveLinks, PostRows, SavedEmpty } from '@/components/features/feed/Archive';
import { ContentDiscussion } from '@/components/features/forum/ContentDiscussion';
import { getNavigationLabels } from '@/components/features/navigation-labels';
import { PlayTracksButton } from '@/components/features/player/PlayTracksButton';
import { QuestionLinks } from '@/components/features/questions/QuestionsTeaser';
import { StructuredData } from '@/components/features/StructuredData';
import { LocalDate } from '@/components/ui/local-date';
import { ArtistImage } from '@/components/ui/media';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { isEnabled } from '@/config/features';
import { loadNamespace } from '@/i18n/messages';
import { readPostComments } from '@/modules/content-actions/post-comments';
import {
  getFavoriteIds,
  hasHeartReaction,
  isGoing,
  postHearts,
} from '@/modules/content-actions/state';
import { series, formatSchema, seriesSchema } from '@/modules/feed/series';
import { contentCopy } from '@/modules/public-content/copy';
import { eventGoogleUrl, tableOfContents } from '@/modules/public-content/editorial';
import { contentSectionLabel, musicPlatformLabel } from '@/modules/public-content/labels';
import { musicCatalog } from '@/modules/public-content/music';
import { publicImage, record, text } from '@/modules/public-content/sanitize';
import {
  contentViewer,
  getBlogComparison,
  getCategories,
  getContentDetail,
  getContentList,
  getGalleryItems,
  savedPosts,
} from '@/modules/public-content/service';
import { videoKindSchema } from '@/modules/public-content/watch';
import { pollsHref } from '@/modules/questions/paths';
import { contentJsonLd } from '@/modules/seo/content';
import { pageJsonLd } from '@/modules/seo/metadata';
import { getSitePolicy } from '@/modules/settings/runtime';

import { BlogCourseTitle } from './BlogTariffs';
import { ContentCards, formatContentDate as formatDate } from './ContentCards';
import { EventLocalTime, ShareButton, StoredInterests } from './ContentInteractions';
import { CoursePlans } from './CoursePlans';
import { EventsCalendar } from './EventsCalendar';
import { FaqSection } from './FaqSection';
import { Gallery } from './Gallery';
import { MusicList } from './MusicList';
import { MutationButton } from './MutationButton';
import { PageBlocks } from './PageBlocks';
import { PostActions } from './PostActions';
import { RichText } from './RichText';
import { VipLock } from './VipLock';
import { VideoDetail, VideoList } from './WatchPage';

import type { Locale } from '@/i18n/config';
import type { ContentCopy } from '@/modules/public-content/copy';
import type {
  ContentList,
  ContentQuery,
  ContentRoute,
  PublicContent,
} from '@/modules/public-content/types';
import type { CSSProperties, ReactNode } from 'react';
import '@/styles/content.css';

export type ContentSearchParams = Record<string, string | string[] | undefined>;
const lockedState = (gate: string) => (gate === 'teaser' ? 'teaser' : 'upsell');
const scalar = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;
export function contentQuery(params: ContentSearchParams): ContentQuery {
  const raw = scalar(params.page);
  return {
    page: raw && /^\d+$/u.test(raw) ? Math.max(1, Math.min(10000, Number(raw))) : 1,
    videoKind: videoKindSchema.safeParse(params.type).data,
    q: scalar(params.q)?.slice(0, 100),
    category: scalar(params.category),
    tag: scalar(params.tag),
    format: formatSchema.safeParse(params.format).data,
    series: seriesSchema.safeParse(params.series).data,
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
function JsonLd({ doc }: { doc: PublicContent }) {
  return <StructuredData json={contentJsonLd(doc)} />;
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
    const saved = route.collection === 'posts' && query.saved === '1';
    if (saved && !(await contentViewer()).user)
      redirect(
        '/' +
          locale +
          '/auth/login?returnTo=' +
          encodeURIComponent('/' + locale + '/journal?saved=1'),
      );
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
    const listPath = route.query?.category
      ? `${base}/category/${encodeURIComponent(route.query.category)}`
      : route.query?.tag
        ? `${base}/tag/${encodeURIComponent(route.query.tag)}`
        : base;
    const collectionTitle = contentSectionLabel(copy, route.collection);
    const calendar = scalar(query.view) === 'calendar';
    const json = pageJsonLd({
      locale,
      pathname: listPath,
      title: collectionTitle,
      description: collectionTitle,
      schema: 'CollectionPage',
    });
    if (route.collection === 'albums') {
      const list = await musicCatalog(locale, filters);
      return (
        <main id="main-content" className="public-content">
          <StructuredData json={json} />
          <MusicList locale={locale} list={list} copy={copy} />
          <Pagination list={list} locale={locale} pathname={listPath} params={query} copy={copy} />
        </main>
      );
    }
    const [list, categories] = await Promise.all([
      saved ? savedPosts(locale, filters.page) : getContentList(route.collection, locale, filters),
      route.collection === 'posts' && !saved ? getCategories(locale) : [],
    ]);
    if (route.collection === 'courses') {
      const course = await getBlogComparison(list, locale);
      if (course) {
        const other = list.docs.filter((doc) => doc.id !== course.id);
        const t = await getTranslations({ locale, namespace: 'courses' });
        return (
          <main id="main-content" className="public-content">
            <StructuredData json={json} />
            <BlogCourseTitle doc={course} catalog />
            <CoursePlans doc={course} locale={locale} />
            {other.length > 0 && (
              <SectionShell title={t('more')} className="content-list">
                <ContentCards docs={other} locale={locale} copy={copy} />
              </SectionShell>
            )}
            <Pagination
              list={list}
              locale={locale}
              pathname={listPath}
              params={query}
              copy={copy}
            />
          </main>
        );
      }
    }
    if (route.collection === 'videos') {
      return (
        <main id="main-content" className="public-content">
          <StructuredData json={json} />
          <VideoList locale={locale} list={list} selected={filters.videoKind} copy={copy} />
        </main>
      );
    }
    return (
      <main id="main-content" className="public-content">
        <StructuredData json={json} />
        <SectionShell
          title={collectionTitle}
          headingLevel={1}
          className={route.collection === 'posts' ? 'content-list content-archive' : 'content-list'}
        >
          {route.collection === 'posts' ? (
            <ArchiveLinks
              locale={locale}
              selected={filters}
              expanded={query.rubrics === '1'}
              saved={saved}
              categories={categories}
              listPath={listPath}
            />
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
              <Form action={`/${locale}/events`} prefetch={false}>
                {calendar && <input type="hidden" name="view" value="calendar" />}
                <input type="hidden" name="tab" value={filters.past ? 'past' : 'upcoming'} />
                <label>
                  {copy.city}
                  <input
                    key={filters.city}
                    name="city"
                    defaultValue={filters.city}
                    maxLength={120}
                  />
                </label>
                <button type="submit" className="pill-button pill-button--outline">
                  {copy.searchButton}
                </button>
              </Form>
            </div>
          ) : null}
          {list.docs.length ? (
            route.collection === 'posts' ? (
              <PostRows posts={list.docs} locale={locale} headingLevel={2} />
            ) : calendar && route.collection === 'events' ? (
              <EventsCalendar events={list.docs} locale={locale} />
            ) : (
              <ContentCards docs={list.docs} locale={locale} copy={copy} headingLevel={2} />
            )
          ) : saved ? (
            <SavedEmpty locale={locale} />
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
        {doc.transcript ? <RichText value={doc.transcript} locale={locale} copy={copy} /> : null}
        {doc.id > 0 && (await getSitePolicy()).features.forum && (
          <MutationButton
            kind="discuss"
            collection={doc.collection}
            id={doc.id}
            locale={locale}
            label={copy.discuss}
            copy={copy}
          />
        )}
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
  const details = (
    <>
      {!unlocked && doc.collection !== 'galleryAlbums' ? (
        <VipLock state={lockedState(doc.gate)} locale={locale} minLevel={doc.minLevel} />
      ) : null}
      {unlocked &&
      doc.id > 0 &&
      (doc.collection === 'posts' || doc.collection === 'videos') &&
      (await getSitePolicy()).features.questions ? (
        <QuestionLinks collection={doc.collection} id={doc.id} locale={locale} />
      ) : null}
      {content}
      {unlocked &&
      doc.id > 0 &&
      doc.collection !== 'posts' &&
      (await getSitePolicy()).features.forum ? (
        <ContentDiscussion collection={doc.collection} id={doc.id} locale={locale} />
      ) : null}
    </>
  );
  if (doc.collection === 'videos') {
    return (
      <main id="main-content" className="public-content">
        <JsonLd doc={doc} />
        <VideoDetail doc={doc} unlocked={unlocked} copy={copy}>
          {details}
        </VideoDetail>
      </main>
    );
  }
  const photoFallback =
    doc.collection === 'posts' && doc.cover
      ? (await loadNamespace(locale, 'feed')).photoUnavailable
      : undefined;
  const coverStyle =
    doc.collection === 'posts' && doc.cover?.width && doc.cover.height
      ? ({ '--post-cover-ratio': doc.cover.width / doc.cover.height } as CSSProperties)
      : undefined;
  return (
    <main id="main-content" className="public-content">
      <JsonLd doc={doc} />
      <article className={`content-detail content-detail--${doc.collection}`}>
        <header className="content-detail__header" style={coverStyle}>
          <p className="brand-overline">
            {doc.collection === 'posts' && doc.series ? (
              <NextLink href={'/' + locale + '/journal?series=' + doc.series}>
                {series[doc.series][locale]}
              </NextLink>
            ) : (
              doc.category?.title || contentSectionLabel(copy, doc.collection)
            )}
          </p>
          <h1 className="brand-title">{doc.title}</h1>
          {doc.subtitle ? <p className="content-subtitle">{doc.subtitle}</p> : null}
          {doc.description && doc.description.trim() !== doc.subtitle?.trim() ? (
            <p className="section-intro">{doc.description}</p>
          ) : null}
          <div className="content-detail__meta">
            {doc.readingTime ? <span>{`${doc.readingTime} ${copy.minutes}`}</span> : null}
            {doc.publishedAt ? <LocalDate locale={locale} value={doc.publishedAt} short /> : null}
          </div>
          {doc.cover ? (
            <ArtistImage
              {...doc.cover}
              placeholderLabel={doc.title}
              fallbackLabel={photoFallback}
              aspect={doc.collection === 'albums' ? '1:1' : '16:9'}
              sizes={
                doc.collection === 'posts'
                  ? '(min-width: 45rem) 42.5rem, calc(100vw - 2rem)'
                  : undefined
              }
              priority
            />
          ) : null}
        </header>
        {details}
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
  const { features } = await getSitePolicy();
  const destination =
    doc.series === 'together' && features.polls
      ? 'polls'
      : doc.series === 'answers' && features.questions
        ? 'questions'
        : doc.series === 'fans' && features.fans
          ? 'fans'
          : doc.series === 'backstage' && features.watch
            ? 'watch'
            : undefined;
  const reacted =
    doc.collection === 'news' ? await hasHeartReaction(viewer, doc.collection, doc.id) : false;
  const post =
    doc.collection === 'posts'
      ? await Promise.all([
          postHearts(viewer.payload.db.drizzle, doc.id, viewer.user?.id),
          features.forum && isEnabled('forum')
            ? readPostComments(viewer.payload, viewer.req, { id: doc.id, locale }, 3)
            : null,
          loadNamespace(locale, 'safety'),
        ])
      : null;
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
      {destination && (
        <NextLink
          className="text-button"
          href={
            destination === 'polls'
              ? pollsHref(locale, features.questions)
              : '/' + locale + '/' + destination
          }
        >
          {(await getNavigationLabels(locale))[destination]}
        </NextLink>
      )}
      {post ? (
        <NextIntlClientProvider messages={{ safety: post[2] }}>
          <PostActions
            key={doc.id}
            id={doc.id}
            title={doc.title}
            href={'/' + locale + doc.pathname}
            locale={locale}
            copy={copy}
            hearts={post[0]}
            preview={post[1]}
            signedIn={Boolean(viewer.user)}
          />
        </NextIntlClientProvider>
      ) : (
        <div id="discussion" className="content-actions">
          <MutationButton
            kind="reaction"
            initialActive={reacted}
            collection={doc.collection}
            id={doc.id}
            locale={locale}
            label={copy.reaction}
            copy={copy}
          />
          {features.forum && (
            <MutationButton
              kind="discuss"
              collection={doc.collection}
              id={doc.id}
              locale={locale}
              label={copy.discuss}
              copy={copy}
            />
          )}
        </div>
      )}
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
                ? [{ image, caption: report.caption ?? '', placeholder: image.alt }]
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
  if (doc.isBlogCourse && !doc.layout.length && !doc.episodes.length) {
    return (
      <>
        <BlogCourseTitle doc={doc} />
        <CoursePlans doc={doc} locale={locale} />
        <FaqSection locale={locale} questions={doc.faqs} />
      </>
    );
  }
  const available = doc.status === 'available';
  const courseHero = (
    <section
      className={`section-shell portal-hero surface-paper${doc.cover ? ' portal-hero--illustrated' : ''}`}
    >
      <div className="section-shell__inner">
        <p className="brand-overline">{copy.sections.courses}</p>
        <div className="portal-hero__heading">
          <h1 className="brand-title">{doc.title}</h1>
        </div>
        {doc.cover ? (
          <ArtistImage {...doc.cover} placeholderLabel={doc.title} aspect="16:9" priority />
        ) : null}
        <p className="section-intro">{doc.description}</p>
        {doc.durationLabel ? <Annotation>{doc.durationLabel}</Annotation> : null}
        {doc.reels.length ? (
          <ReelsField label={copy.latest}>
            {doc.reels.map((reel, index) => (
              <FloatingReelCard
                key={index}
                title={reel.title}
                headingLevel={2}
                platform={reel.platform}
                placeholder={reel.title}
                href={reel.url}
                image={reel.poster}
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
        <PageBlocks
          blocks={doc.layout}
          locale={locale}
          course={doc}
          contentScope={`${doc.collection}:${doc.id}`}
        />
      ) : (
        <>
          {courseHero}
          <SectionShell title={copy.manifesto} surface="olive">
            <RichText value={doc.body} locale={locale} copy={copy} />
          </SectionShell>
          {doc.audience.length ? (
            <SectionShell title={copy.audience} surface="ink">
              <StoredInterests
                scope={`${doc.collection}:${doc.id}:audience`}
                items={doc.audience}
                title={copy.audience}
                copy={copy}
              />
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
                        image: episode.cover,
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
                  image={episode.cover}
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
      {!doc.layout
        .map(record)
        .some(
          (block) =>
            block.blockType === 'chatFAQ' && Array.isArray(block.items) && block.items.length,
        ) && <FaqSection locale={locale} questions={doc.faqs} />}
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
