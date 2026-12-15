import 'server-only';

import { unstable_cache } from 'next/cache';
import { headers } from 'next/headers';
import { cache } from 'react';

import { isStaff } from '@/access';
import { getPayloadClient } from '@/lib/payload';
import { decide } from '@/modules/access/decide';
import { getContentViewer } from '@/modules/access/viewer';
import { blogCourseLegacyId } from '@/modules/courses/blog-identity';
import { demoEpisode } from '@/modules/demo/channel';
import { formatSchema, seriesSchema } from '@/modules/feed/series';

import { contentCopy } from './copy';
import { eventCity, eventCover } from './events';
import { contentPath, resolveContentRoute } from './paths';
import {
  contentFaqs,
  contentTariffs,
  contentInterests,
  editorialBlocks,
  editorialDocument,
  lexicalText,
  number,
  publicHref,
  publicImage,
  publicPostCover,
  record,
  relationId,
  rows,
  text,
} from './sanitize';
import { getHomeCounts } from './stats';
import { watchCatalog } from './watch';

import type { ContentCollection, ContentList, ContentQuery, PublicContent } from './types';
import type { Locale } from '@/i18n/config';
import type { Where } from 'payload';

async function editorialPreview(): Promise<boolean> {
  return (
    (await headers()).get('x-content-preview') === '1' && isStaff((await contentViewer()).user)
  );
}

const parentPublished = (): Where => ({
  or: [
    { 'album.publishedAt': { less_than_equal: new Date().toISOString() } },
    { 'album.publishedAt': { exists: false } },
  ],
});

const publicWhere = (): Where => ({
  and: [
    { _status: { equals: 'published' } },
    {
      or: [
        { publishedAt: { less_than_equal: new Date().toISOString() } },
        { publishedAt: { exists: false } },
      ],
    },
  ],
});
const summaries = {
  demo: true,
  title: true,
  slug: true,
  legacyId: true,
  description: true,
  excerpt: true,
  subtitle: true,
  cover: true,
  poster: true,
  publishedAt: true,
  minLevel: true,
  readingTime: true,
  category: true,
  tags: true,
  pinned: true,
  series: true,
  format: true,
  releaseDate: true,
  duration: true,
  playCount: true,
  album: true,
  city: true,
  venue: true,
  startsAt: true,
  timezone: true,
  goingCount: true,
  status: true,
  isPublished: true,
  caption: true,
  blurhash: true,
} as const;
export const contentViewer = cache(async () => getContentViewer(await headers()));

export async function getEventCities(locale: Locale) {
  const { payload, req } = await contentViewer();
  const cities = new Set<string>();
  let page = 1;
  while (true) {
    const result = await payload.findDistinct({
      collection: 'events',
      field: 'city',
      req,
      sort: 'city',
      depth: 0,
      locale,
      overrideAccess: false,
      where: { and: [publicWhere(), { title: { exists: true } }, { slug: { exists: true } }] },
      limit: 100,
      page,
    });
    for (const { city } of result.values) if (city) cities.add(eventCity(city)?.[locale] ?? city);
    if (!result.hasNextPage) break;
    page++;
  }
  return [...cities].sort((a, b) => a.localeCompare(b, locale));
}

export async function getCategories(locale: Locale) {
  const viewer = await contentViewer();
  const result = await viewer.payload.find({
    collection: 'postCategories',
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    limit: 100,
    depth: 0,
    sort: 'title',
    where: { and: [{ title: { exists: true } }, { slug: { exists: true } }] },
    select: { title: true, slug: true },
  });
  return result.docs.map((category) => ({
    id: category.id,
    title: category.title,
    slug: category.slug,
  }));
}

function youtubeCover(id: string, alt: string) {
  const base = `https://i.ytimg.com/vi/${id}/`;
  return {
    src: base + 'maxresdefault.jpg',
    fallbackSrc: base + 'hqdefault.jpg',
    alt,
    width: 1280,
    height: 720,
  };
}

function postCover(doc: Record<string, unknown>, slug: string) {
  const title = text(doc.title);
  if (!doc.cover && doc.demo === true) {
    const episode = demoEpisode(slug);
    if (episode) return youtubeCover(episode.id, title);
  }
  return publicPostCover(doc.cover, title);
}

export function toPublicContent(
  value: unknown,
  collection: ContentCollection,
  locale: Locale,
  level = 0,
  userId?: number | string,
): PublicContent {
  const doc = record(value);
  const album = record(doc.album);
  const minLevel = Math.max(
    number(doc.minLevel) ?? 0,
    collection === 'tracks' || collection === 'galleryItems' ? (number(album.minLevel) ?? 0) : 0,
  );
  const gate = decide(userId ? { id: userId, level } : null, minLevel);
  const unlocked = gate === 'open' || gate === 'granted';
  const slug = text(doc.slug);
  const pathname = contentPath(collection, slug, text(album.slug));
  const category = record(doc.category);
  const provider =
    doc.provider === 'youtube' || doc.provider === 'vk' || doc.provider === 'file'
      ? doc.provider
      : undefined;
  const lat = number(doc.lat),
    lng = number(doc.lng);
  const maps =
    lat !== undefined && lng !== undefined
      ? `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([text(doc.venue), text(doc.city)].filter(Boolean).join(' '))}`;
  return {
    id: number(doc.id) ?? 0,
    collection,
    title: text(doc.title) || text(doc.caption),
    slug,
    pathname,
    locale,
    alternates: { [locale]: pathname },
    description: text(doc.excerpt) || text(doc.description) || lexicalText(doc.description),
    subtitle: text(doc.subtitle) || text(doc.promise) || undefined,
    cover:
      collection === 'posts'
        ? postCover(doc, slug)
        : publicImage(doc.cover) ||
          publicImage(doc.poster) ||
          (collection === 'events' ? eventCover(text(doc.city)) : undefined),
    publishedAt: text(doc.publishedAt) || undefined,
    minLevel,
    blurhash: text(doc.blurhash) || undefined,
    gate,
    body: unlocked
      ? editorialDocument(
          doc.body ?? (typeof doc.description === 'object' ? doc.description : undefined),
        )
      : undefined,
    transcript: unlocked ? editorialDocument(doc.transcript) : undefined,
    lyrics: unlocked ? editorialDocument(doc.lyrics) : undefined,
    readingTime: number(doc.readingTime),
    category: relationId(category)
      ? { id: relationId(category) ?? 0, title: text(category.title), slug: text(category.slug) }
      : undefined,
    tags: rows(doc.tags).map((tag) => text(tag.text)),
    pinned: doc.pinned === true,
    series: seriesSchema.safeParse(doc.series).data,
    format: formatSchema.safeParse(doc.format).data,
    releaseDate: text(doc.releaseDate) || undefined,
    links: rows(doc.links).flatMap((link) => {
      const href = publicHref(link.url);
      return href ? [{ label: text(link.platform), href }] : [];
    }),
    duration: number(doc.duration),
    playCount: number(doc.playCount),
    album: relationId(album)
      ? { id: relationId(album) ?? 0, title: text(album.title), slug: text(album.slug) }
      : undefined,
    provider: unlocked ? provider : undefined,
    externalId: unlocked ? text(doc.externalId) || undefined : undefined,
    chapters: unlocked
      ? rows(doc.chapters).map((chapter) => ({
          startsAt: number(chapter.startsAt) ?? 0,
          title: text(chapter.title),
        }))
      : [],
    city: text(doc.city) || undefined,
    venue: text(doc.venue) || undefined,
    startsAt: text(doc.startsAt) || undefined,
    timezone: text(doc.timezone) || undefined,
    ticketUrl: publicHref(doc.ticketUrl),
    mapUrl: collection === 'events' ? maps : undefined,
    goingCount: number(doc.goingCount),
    status: text(doc.status) || undefined,
    episodes: rows(doc.episodes).map((episode) => ({
      number: number(episode.number) ?? 0,
      title: text(episode.title),
      summary: text(episode.summary),
      cover: publicImage(episode.cover),
      releaseDate: text(episode.releaseDate) || undefined,
      body: unlocked ? editorialDocument(episode.body) : undefined,
      isFreePreview: episode.isFreePreview === true,
    })),
    stats: rows(doc.stats).map((stat) => ({ value: text(stat.value), label: text(stat.label) })),
    audience: contentInterests(doc.audienceChecklist),
    outcomes: rows(doc.outcomes).map((row) => text(row.text)),
    isBlogCourse: collection === 'courses' && doc.legacyId === blogCourseLegacyId,
    tariffs: contentTariffs(doc.tariffs),
    layout: unlocked ? editorialBlocks(doc.layout) : [],
    externalCheckoutUrl: publicHref(doc.externalCheckoutUrl),
    nativeCheckoutEnabled: doc.nativeCheckoutEnabled === true,
    minLevelDiscount: number(doc.minLevelDiscount) ?? 0,
    durationLabel: text(doc.durationLabel) || undefined,
    faqs: contentFaqs(doc.faqItems),
    reels: rows(doc.reels).map((reel) => ({
      title: text(reel.title),
      platform: text(reel.platform),
      url: unlocked && (number(reel.minLevel) ?? 0) === 0 ? publicHref(reel.url) : undefined,
      poster: publicImage(reel.poster),
    })),
  };
}

function watchVideo(value: unknown, locale: Locale, level: number, userId?: number | string) {
  const doc = toPublicContent(value, 'videos', locale, level, userId);
  if (!doc.cover && doc.externalId) doc.cover = youtubeCover(doc.externalId, doc.title);
  doc.isShort = record(value).isShort === true;
  if (!doc.id) doc.alternates = { ru: doc.pathname, uk: doc.pathname };
  return doc;
}

export async function moreVideos(locale: Locale, slug: string) {
  const { docs } = await getContentList('videos', locale);
  const position = docs.findIndex((video) => video.slug === slug);
  const rest = position < 0 ? docs : [...docs.slice(position + 1), ...docs.slice(0, position)];
  return rest.filter((video) => video.gate === 'open' || video.gate === 'granted').slice(0, 4);
}

export async function getContentList(
  collection: ContentCollection,
  locale: Locale,
  query: ContentQuery = {},
): Promise<ContentList> {
  const page = Math.max(1, Math.min(10000, query.page ?? 1));
  if (collection === 'videos') {
    const [catalog, viewer] = await Promise.all([watchCatalog(locale, false), contentViewer()]);
    const term = query.q?.slice(0, 100).trim().toLowerCase();
    const clips = (catalog ?? []).filter(
      (item) =>
        (!term || item.title.toLowerCase().includes(term)) &&
        (!query.videoKind || item.isShort === (query.videoKind === 'shorts')),
    );
    return {
      docs:
        page === 1
          ? clips.map((clip) => watchVideo(clip, locale, viewer.level, viewer.user?.id))
          : [],
      page,
      totalDocs: clips.length,
      totalPages: clips.length ? 1 : 0,
      hasNextPage: false,
      unavailable: catalog === null,
    };
  }
  const getCached = unstable_cache(
    async () => {
      const payload = await getPayloadClient();
      const filters: Where[] = [publicWhere()];
      if (collection === 'tracks')
        filters.push(
          { 'album._status': { equals: 'published' } },
          { 'album.isPublished': { equals: true } },
          parentPublished(),
        );
      if (collection === 'albums')
        filters.push({ isPublished: { equals: true } }, { demo: { not_equals: true } });
      const homePosts = collection === 'posts' ? query.homePosts : undefined;
      if (homePosts) {
        filters.push(
          { minLevel: homePosts === 'vip' ? { greater_than: 0 } : { equals: 0 } },
          { title: { exists: true } },
          { slug: { exists: true } },
        );
        if (homePosts === 'pinned') filters.push({ pinned: { equals: true } });
      }
      if (query.q)
        filters.push({
          or: [
            { title: { like: query.q.slice(0, 100) } },
            ...(collection === 'posts' ? [{ excerpt: { like: query.q.slice(0, 100) } }] : []),
          ],
        });
      if (query.category) filters.push({ 'category.slug': { equals: query.category } });
      if (collection === 'posts' && query.series)
        filters.push({ series: { equals: query.series } });
      if (collection === 'posts' && query.format)
        filters.push({ format: { equals: query.format } });
      if (query.tag) filters.push({ 'tags.text': { equals: query.tag } });
      if (query.city) {
        const city = collection === 'events' ? eventCity(query.city) : undefined;
        filters.push({ city: city ? { in: [city.id, city.ru, city.uk] } : { equals: query.city } });
      }
      if (query.album) filters.push({ album: { equals: query.album } });
      if (collection === 'events')
        filters.push({
          startsAt: query.past
            ? { less_than: new Date().toISOString() }
            : { greater_than_equal: new Date().toISOString() },
        });
      const result = await payload.find({
        collection,
        locale,
        fallbackLocale: false,
        overrideAccess: true,
        depth: 1,
        limit: homePosts ? (homePosts === 'recent' ? 4 : 1) : 18,
        page,
        where: { and: filters },
        sort:
          collection === 'events'
            ? query.past
              ? '-startsAt'
              : 'startsAt'
            : collection === 'tracks'
              ? 'position'
              : collection === 'posts'
                ? homePosts === 'recent' || homePosts === 'pinned'
                  ? ['-publishedAt', '-id']
                  : ['-pinned', '-publishedAt']
                : '-publishedAt',
        select: summaries,
      });
      return {
        docs: result.docs.map((doc) => toPublicContent(doc, collection, locale)),
        page: result.page ?? page,
        totalPages: result.totalPages,
        totalDocs: result.totalDocs,
        hasNextPage: result.hasNextPage,
      };
    },
    ['public-content', collection, locale, JSON.stringify({ ...query, page })],
    { tags: ['public-content', `content:${collection}`], revalidate: 60 },
  );
  const result = await getCached();
  const viewer = await contentViewer();
  return {
    ...result,
    docs: result.docs
      .filter((doc) => Boolean(doc.title && doc.slug) || collection === 'galleryItems')
      .map((doc) => ({
        ...doc,
        gate: decide(
          viewer.user ? { id: viewer.user.id, level: viewer.level } : null,
          doc.minLevel,
        ),
      })),
  };
}

// The shared list cache only contains summaries. Read the one comparison for the current
// viewer, keeping lessons and other course content out of the catalogue.
export async function getBlogComparison(list: ContentList, locale: Locale) {
  const summary = list.docs.find((doc) => doc.isBlogCourse);
  if (!summary || (summary.gate !== 'open' && summary.gate !== 'granted')) return null;
  const { payload, user, level } = await contentViewer();
  const result = await payload.find({
    collection: 'courses',
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    user,
    depth: 1,
    limit: 1,
    where: {
      and: [
        publicWhere(),
        { id: { equals: summary.id } },
        { legacyId: { equals: blogCourseLegacyId } },
      ],
    },
    select: {
      title: true,
      slug: true,
      legacyId: true,
      status: true,
      minLevel: true,
      nativeCheckoutEnabled: true,
      minLevelDiscount: true,
      tariffs: true,
    },
  });
  const doc = toPublicContent(result.docs[0], 'courses', locale, level, user?.id);
  return doc.title &&
    doc.slug &&
    doc.tariffs.length &&
    (doc.gate === 'open' || doc.gate === 'granted')
    ? doc
    : null;
}

// Personal lists never enter the shared public-content cache.
export async function savedPosts(locale: Locale, page = 1): Promise<ContentList> {
  const { payload, req, user, level } = await contentViewer();
  if (!user) return { docs: [], page: 1, totalDocs: 0, totalPages: 0, hasNextPage: false };
  const records = await payload.find({
    collection: 'favorites',
    req,
    user,
    overrideAccess: false,
    depth: 0,
    limit: 18,
    page,
    sort: '-id',
    where: { user: { equals: user.id }, targetCollection: { equals: 'posts' } },
    select: { targetId: true },
  });
  const ids = records.docs.map((f) => f.targetId);
  const items = ids.length
    ? await payload.find({
        collection: 'posts',
        req,
        user,
        overrideAccess: false,
        locale,
        fallbackLocale: false,
        depth: 1,
        limit: ids.length,
        where: { and: [publicWhere(), { id: { in: ids } }] },
        select: summaries,
      })
    : null;
  const docs = (items?.docs ?? [])
    .map((doc) => toPublicContent(doc, 'posts', locale, level, user.id))
    .filter((doc) => Boolean(doc.slug && doc.title))
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return {
    docs,
    page: records.page ?? page,
    totalPages: records.totalPages,
    totalDocs: records.totalDocs,
    hasNextPage: records.hasNextPage,
  };
}

export const getContentDetail = cache(
  async (
    collection: ContentCollection,
    slug: string,
    locale: Locale,
  ): Promise<PublicContent | null> => {
    const viewer = await contentViewer();
    const draft = await editorialPreview();
    const clip =
      collection === 'videos'
        ? (await watchCatalog(locale, draft))?.find((item) => item.slug === slug)
        : undefined;
    if (collection === 'videos' && !clip) return null;
    const summary =
      clip ??
      (
        await viewer.payload.find({
          collection,
          locale,
          draft,
          fallbackLocale: false,
          overrideAccess: true,
          depth: 1,
          limit: 1,
          where: {
            and: [
              ...(draft ? [] : [publicWhere()]),
              ...(collection === 'tracks' && !draft
                ? [
                    { 'album._status': { equals: 'published' } },
                    { 'album.isPublished': { equals: true } },
                    parentPublished(),
                  ]
                : []),
              { slug: { equals: slug } },
              ...(collection === 'albums' && !draft ? [{ isPublished: { equals: true } }] : []),
            ],
          },
          select: summaries,
        })
      ).docs[0];
    if (!summary) return null;
    const mapped = clip
      ? watchVideo(clip, locale, viewer.level, viewer.user?.id)
      : toPublicContent(summary, collection, locale, viewer.level, viewer.user?.id);
    if (clip && !clip.id) return mapped;
    let result = mapped;
    if (mapped.gate === 'open' || mapped.gate === 'granted') {
      const full = await viewer.payload.findByID({
        collection,
        id: mapped.id,
        locale,
        draft,
        fallbackLocale: false,
        overrideAccess: false,
        user: viewer.user,
        depth: 2,
      });
      if (clip) {
        if (
          !('provider' in full) ||
          full.provider !== 'youtube' ||
          full.externalId !== clip.externalId
        )
          return null;
        result = watchVideo(
          { ...full, isShort: clip.isShort },
          locale,
          viewer.level,
          viewer.user?.id,
        );
      } else result = toPublicContent(full, collection, locale, viewer.level, viewer.user?.id);
    }
    const sibling = await viewer.payload.findByID({
      collection,
      id: mapped.id,
      draft,
      locale: locale === 'ru' ? 'uk' : 'ru',
      fallbackLocale: false,
      overrideAccess: true,
      depth: 1,
      select: { slug: true, album: true },
    });
    const other = record(sibling);
    const otherSlug = text(other.slug);
    if (otherSlug)
      result.alternates[locale === 'ru' ? 'uk' : 'ru'] = contentPath(
        collection,
        otherSlug,
        text(record(other.album).slug),
      );
    return result;
  },
);

export async function getGalleryItems(
  albumId: number,
  locale: Locale,
  page = 1,
  parentMinLevel = 0,
): Promise<ContentList> {
  const viewer = await contentViewer();
  const result = await viewer.payload.find({
    collection: 'galleryItems',
    locale,
    fallbackLocale: false,
    overrideAccess: true,
    depth: 0,
    page,
    limit: 30,
    sort: '-takenAt',
    where: {
      and: [
        publicWhere(),
        { 'album._status': { equals: 'published' } },
        parentPublished(),
        { album: { equals: albumId } },
      ],
    },
    select: { caption: true, minLevel: true, blurhash: true, publishedAt: true },
  });
  return {
    docs: result.docs.map((doc) => ({
      ...toPublicContent(
        { ...record(doc), minLevel: Math.max(doc.minLevel ?? 0, parentMinLevel) },
        'galleryItems',
        locale,
        viewer.level,
        viewer.user?.id,
      ),
      slug: String(doc.id),
    })),
    page: result.page ?? 1,
    totalPages: result.totalPages,
    totalDocs: result.totalDocs,
    hasNextPage: result.hasNextPage,
  };
}

export async function getPageLayout(key: 'home' | 'about', locale: Locale): Promise<unknown[]> {
  const { payload, user } = await contentViewer();
  const draft = await editorialPreview();
  const result = await payload.find({
    collection: 'pages',
    locale,
    draft,
    user,
    fallbackLocale: false,
    overrideAccess: false,
    depth: 2,
    limit: 1,
    where: {
      and: [{ key: { equals: key } }, ...(draft ? [] : [{ status: { equals: 'published' } }])],
    },
    select: { layout: true, homePresentation: true, demo: true },
  });
  const doc = result.docs[0];
  if (
    key === 'home' &&
    (doc?.homePresentation === 'feed' || (doc?.demo && doc.homePresentation !== 'blocks'))
  )
    return [];
  return editorialBlocks(doc?.layout);
}

export const getHomeLayout = (locale: Locale) => getPageLayout('home', locale);

export async function listContentPaths(locale: Locale) {
  const payload = await getPayloadClient();
  const paths: { pathname: string; updatedAt: string }[] = [];
  for (const collection of [
    'albums',
    'tracks',
    'galleryAlbums',
    'events',
    'news',
    'posts',
    'courses',
  ] as const) {
    let page = 1,
      hasNext = true;
    while (hasNext) {
      const result = await payload.find({
        collection,
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        depth: 1,
        limit: 100,
        page,
        where: {
          and: [
            publicWhere(),
            ...(collection === 'albums' ? [{ isPublished: { equals: true } }] : []),
            ...(collection === 'tracks'
              ? [
                  { 'album._status': { equals: 'published' } },
                  { 'album.isPublished': { equals: true } },
                  parentPublished(),
                ]
              : []),
          ],
        },
        select: { title: true, slug: true, album: true, updatedAt: true },
      });
      for (const doc of result.docs) {
        const row = record(doc);
        const pathname = contentPath(collection, text(row.slug), text(record(row.album).slug));
        if (
          text(row.title) &&
          text(row.slug) &&
          resolveContentRoute(pathname.split('/').slice(1)) &&
          (collection !== 'tracks' || text(record(row.album).slug))
        )
          paths.push({
            pathname,
            updatedAt: text(row.updatedAt),
          });
      }
      hasNext = result.hasNextPage;
      page += 1;
    }
  }
  for (const clip of (await watchCatalog(locale)) ?? []) {
    if (clip.minLevel === 0)
      paths.push({ pathname: contentPath('videos', clip.slug), updatedAt: clip.updatedAt });
  }
  return paths;
}

export async function getHomeStats(locale: Locale): Promise<{ value: string; label: string }[]> {
  const copy = contentCopy(locale);
  const counts = await getHomeCounts(publicWhere());
  const formatter = new Intl.NumberFormat(locale);
  return [
    { value: formatter.format(counts.users), label: copy.fans },
    { value: formatter.format(counts.tracks), label: copy.songs },
    { value: formatter.format(counts.posts), label: copy.stories },
  ];
}

export async function getHomeFilm(locale: Locale) {
  const payload = await getPayloadClient();
  const [fans, artist] = await Promise.all([
    payload.find({
      collection: 'fanUploads',
      locale,
      overrideAccess: false,
      depth: 1,
      limit: 4,
      sort: '-approvedAt',
      where: { status: { equals: 'approved' } },
      select: { media: true, poster: true, caption: true },
    }),
    payload.find({
      collection: 'galleryItems',
      locale,
      overrideAccess: false,
      depth: 1,
      limit: 4,
      sort: '-publishedAt',
      where: {
        and: [publicWhere(), { 'album._status': { equals: 'published' } }, parentPublished()],
      },
      select: { photo: true, caption: true },
    }),
  ]);
  const fanPhotos = fans.docs.flatMap((doc) => {
    const image = publicImage(doc.poster ?? doc.media);
    return image
      ? [{ src: image.src, image, caption: doc.caption ?? image.alt, placeholder: image.alt }]
      : [];
  });
  const artistPhotos = artist.docs.flatMap((doc) => {
    if (doc.photo.relationTo !== 'media') return [];
    const image = publicImage(doc.photo.value);
    return image
      ? [{ src: image.src, image, caption: doc.caption ?? image.alt, placeholder: image.alt }]
      : [];
  });
  return [...artistPhotos, ...fanPhotos];
}

export async function getHomeReels(locale: Locale) {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: 'reels',
    locale,
    fallbackLocale: false,
    overrideAccess: false,
    depth: 1,
    limit: 12,
    sort: ['-demo', 'sort'],
    where: { isFeatured: { equals: true } },
    select: { title: true, platform: true, url: true, poster: true, minLevel: true },
  });
  return result.docs
    .filter((reel) => (reel.minLevel ?? 0) === 0)
    .map((reel) => ({
      title: reel.title,
      platform: reel.platform,
      url: (number(reel.minLevel) ?? 0) === 0 ? publicHref(reel.url) : undefined,
      poster: publicImage(reel.poster),
    }));
}
