import 'server-only';

import { getContentList } from './service';
import { channelReleases, type YouTubeRelease } from './youtube-releases';
import snapshot from './youtube-releases.json';

import type { ContentQuery } from './types';
import type { Locale } from '@/i18n/config';

const savedCovers = new Set(snapshot.map(({ playlistId }) => playlistId));
const pageSize = 20;

function releaseCard({ title, playlistId, videoId, coverUrl }: YouTubeRelease) {
  const local = savedCovers.has(playlistId) ? `/music/${playlistId}.webp` : undefined;
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
  return {
    playlistId,
    title,
    src: coverUrl ?? local ?? thumbnail,
    fallbackSrc: coverUrl ? (local ?? thumbnail) : local ? thumbnail : undefined,
    embed: `https://www.youtube-nocookie.com/embed/${videoId}?list=${playlistId}&autoplay=1&rel=0&playsinline=1`,
    href: `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`,
  };
}

export async function musicCatalog(locale: Locale, query: ContentQuery) {
  const term = query.q?.slice(0, 100).trim().toLowerCase();
  const [albums, releases] = await Promise.all([
    getContentList('albums', locale, { page: query.page, q: term }),
    channelReleases(),
  ]);
  const matches = term
    ? releases.filter(({ title }) => title.toLowerCase().includes(term))
    : releases;
  const start = (albums.page - 1) * pageSize;
  const totalPages = Math.max(albums.totalPages, Math.ceil(matches.length / pageSize));
  return {
    ...albums,
    releases: matches.slice(start, start + pageSize).map(releaseCard),
    totalDocs: albums.totalDocs + matches.length,
    totalPages,
    hasNextPage: albums.page < totalPages,
  };
}

export type MusicCatalog = Awaited<ReturnType<typeof musicCatalog>>;
