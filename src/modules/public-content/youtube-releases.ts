import 'server-only';

import { DomUtils, parseDocument } from 'htmlparser2';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';

import { logger } from '@/lib/logger';
import { readBoundedBody } from '@/modules/security/request-body';

import { record, rows, text } from './sanitize';
import { channelId, channelUrl } from './youtube';
import snapshot from './youtube-releases.json';

export const releasesUrl = `${channelUrl}/releases`;
const releaseSchema = z.object({
  playlistId: z.string().regex(/^OLAK5uy_[\w-]{33}$/u),
  videoId: z.string().regex(/^[\w-]{11}$/u),
  title: z.string().trim().min(1).max(200),
});
export type YouTubeRelease = z.infer<typeof releaseSchema> & { coverUrl?: string };

function field(value: unknown, ...keys: string[]) {
  return keys.reduce<unknown>((node, key) => record(node)[key], value);
}

function initialData(html: string): unknown {
  const scripts = DomUtils.getElementsByTagName('script', parseDocument(html).children);
  const marker = 'var ytInitialData = ';
  for (const script of scripts) {
    const source = DomUtils.textContent(script).trim();
    if (!source.startsWith(marker)) continue;
    try {
      return JSON.parse(source.slice(marker.length).replace(/;$/u, ''));
    } catch {
      return null;
    }
  }
}

function creditsArtist(playlist: unknown) {
  // A collaboration can list Grey Wiese last. The release type after the separator also has a link.
  for (const run of rows(field(playlist, 'shortBylineText', 'runs'))) {
    if (text(run.text).trim() === '·') break;
    if (field(run.navigationEndpoint, 'browseEndpoint', 'browseId') === channelId) return true;
  }
  return false;
}

function coverUrl(playlist: unknown, playlistId: string) {
  const renderer = field(playlist, 'thumbnailRenderer', 'playlistCustomThumbnailRenderer');
  const expected = `https://i9.ytimg.com/s_p/${playlistId}/sddefault.jpg?`;
  for (const image of rows(field(renderer, 'thumbnail', 'thumbnails'))) {
    const url = text(image.url);
    if (
      image.width === 640 &&
      image.height === 640 &&
      url.startsWith(expected) &&
      /^[\w.=&-]{1,512}$/u.test(url.slice(expected.length))
    )
      return url;
  }
}

function parseRelease(item: unknown): YouTubeRelease | null {
  const playlist = record(field(item, 'richItemRenderer', 'content', 'playlistRenderer'));
  const watch = record(field(playlist, 'navigationEndpoint', 'watchEndpoint'));
  const result = releaseSchema.safeParse({
    playlistId: playlist.playlistId,
    videoId: watch.videoId,
    title: field(playlist, 'title', 'simpleText'),
  });
  if (!result.success || watch.playlistId !== result.data.playlistId || !creditsArtist(playlist))
    return null;
  const url = coverUrl(playlist, result.data.playlistId);
  return url ? { ...result.data, coverUrl: url } : result.data;
}

export function parseChannelReleases(html: string): YouTubeRelease[] | null {
  const data = initialData(html);
  if (field(data, 'metadata', 'channelMetadataRenderer', 'externalId') !== channelId) return null;
  const tabs = rows(field(data, 'contents', 'twoColumnBrowseResultsRenderer', 'tabs'));
  const selected = tabs
    .map((tab) => record(tab.tabRenderer))
    .filter((tab) => tab.selected === true);
  const tab = selected[0];
  if (!tab || selected.length !== 1) return null;
  const path = field(tab.endpoint, 'commandMetadata', 'webCommandMetadata', 'url');
  if (
    field(tab.endpoint, 'browseEndpoint', 'browseId') !== channelId ||
    (path !== '/@GreyWiese/releases' && path !== `/channel/${channelId}/releases`)
  )
    return null;

  const releases = new Map<string, YouTubeRelease>();
  for (const item of rows(field(tab.content, 'richGridRenderer', 'contents'))) {
    // Never cache a partial grid, including a future page with a continuation marker.
    const release = parseRelease(item);
    if (!release) return null;
    const existing = releases.get(release.playlistId);
    if (existing && (existing.videoId !== release.videoId || existing.title !== release.title))
      return null;
    releases.set(release.playlistId, release);
  }
  return releases.size ? [...releases.values()] : null;
}

async function fetchReleases() {
  const response = await fetch(releasesUrl, {
    headers: { Accept: 'text/html', 'User-Agent': '' },
    signal: AbortSignal.timeout(3500),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('YouTube releases unavailable');
  }
  const bytes = await readBoundedBody(response, 2 * 1024 * 1024);
  const releases = parseChannelReleases(new TextDecoder().decode(bytes));
  if (!releases) throw new Error('Invalid YouTube releases');
  return releases;
}

export async function channelReleases(): Promise<YouTubeRelease[]> {
  const read = unstable_cache(fetchReleases, ['youtube', channelId, 'releases'], {
    revalidate: 600,
  });
  try {
    return await read();
  } catch (error) {
    logger.warn({ err: error }, 'Could not load YouTube releases');
    return releaseSchema.array().parse(snapshot);
  }
}
