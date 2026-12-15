import { afterEach, describe, expect, it, vi } from 'vitest';

import { channelReleases, parseChannelReleases, releasesUrl } from './youtube-releases';
import snapshot from './youtube-releases.json';

vi.mock('next/cache', () => ({ unstable_cache: (read: () => Promise<unknown>) => read }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));

const owner = 'UC1cyGje-DRza7ei9M_oYHNA';
const first = { playlistId: 'OLAK5uy_' + 'a'.repeat(33), videoId: '123456789ab', title: 'A & B' };
const second = { playlistId: 'OLAK5uy_' + 'b'.repeat(33), videoId: '123456789cd', title: 'C' };
const image = `https://i9.ytimg.com/s_p/${first.playlistId}/sddefault.jpg?sqp=abc=&rs=abc-1&v=123`;
const credit = (browseId: string) => ({ navigationEndpoint: { browseEndpoint: { browseId } } });

function item(release = first, overrides: Record<string, unknown> = {}) {
  const { playlistId, videoId, title } = release;
  const playlistRenderer = {
    playlistId,
    title: { simpleText: title },
    navigationEndpoint: { watchEndpoint: { playlistId, videoId } },
    shortBylineText: { runs: [credit(owner)] },
    ...overrides,
  };
  return { richItemRenderer: { content: { playlistRenderer } } };
}

function page(contents: unknown[], url = '/@GreyWiese/releases', browseId = owner) {
  const tabRenderer = {
    selected: true,
    endpoint: {
      commandMetadata: { webCommandMetadata: { url } },
      browseEndpoint: { browseId },
    },
    content: { richGridRenderer: { contents } },
  };
  const tabs = [{ tabRenderer: { selected: false } }, { tabRenderer }];
  const data = {
    metadata: { channelMetadataRenderer: { externalId: owner } },
    contents: { twoColumnBrowseResultsRenderer: { tabs } },
  };
  return `<script nonce="nonce">var ytInitialData = ${JSON.stringify(data)};</script>`;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Grey Wiese releases', () => {
  it('keeps channel order and collaborations without repeating a playlist', () => {
    const collaboration = item(second, {
      shortBylineText: { runs: [credit('another'), { text: ', ' }, credit(owner)] },
    });
    const data = page([collaboration, item(), collaboration], `/channel/${owner}/releases`);
    expect(parseChannelReleases(data)).toEqual([second, first]);
  });

  it('requires the selected Releases tab, channel metadata and an actual artist credit', () => {
    const data = page([item()]);
    const wrongArtist = item(first, {
      shortBylineText: { runs: [credit('another'), { text: ' · ' }, credit(owner)] },
    });
    for (const html of [
      data.replace(owner, 'another'),
      data.replace('"selected":true', '"selected":false'),
      page([item()], '/@GreyWiese/videos'),
      page([item()], undefined, 'another'),
      page([wrongArtist]),
    ])
      expect(parseChannelReleases(html)).toBeNull();
  });

  it('rejects invalid IDs, contradictory data and incomplete grids as a whole', () => {
    for (const invalid of [
      item({ ...first, playlistId: 'PL' + 'a'.repeat(39) }),
      item({ ...first, videoId: '123456789/a' }),
      item({ ...first, title: ' ' }),
      item(first, { playlistId: second.playlistId }),
      item({ ...first, videoId: second.videoId }),
      { continuationItemRenderer: {} },
    ])
      expect(parseChannelReleases(page([item(), invalid]))).toBeNull();
    expect(parseChannelReleases(page([]))).toBeNull();
    expect(parseChannelReleases('<script>var ytInitialData = {bad};</script>')).toBeNull();
  });

  it('keeps only an exact square YouTube image belonging to this release', () => {
    const withCover = (url: string, width = 640) => {
      const thumbnail = { thumbnails: [{ url, width, height: 640 }] };
      const thumbnailRenderer = { playlistCustomThumbnailRenderer: { thumbnail } };
      return parseChannelReleases(page([item(first, { thumbnailRenderer })]));
    };
    expect(withCover(image)).toEqual([{ ...first, coverUrl: image }]);
    expect(withCover(image, 480)).toEqual([first]);
    expect(withCover(image.replace(first.playlistId, second.playlistId))).toEqual([first]);
    expect(withCover(image.replace('i9.ytimg.com', 'evil.example'))).toEqual([first]);
    expect(withCover(image + '#fragment')).toEqual([first]);
  });

  it('requests only the pinned channel and uses the complete snapshot on failure', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(page([item()])))
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(new Response(page([item()]) + ' '.repeat(2 * 1024 * 1024)))
      .mockResolvedValueOnce(new Response('<html/>'))
      .mockRejectedValueOnce(new Error('timeout'));
    vi.stubGlobal('fetch', send);
    expect(await channelReleases()).toEqual([first]);
    expect(releasesUrl).toBe(`https://www.youtube.com/channel/${owner}/releases`);
    expect(send).toHaveBeenCalledWith(
      releasesUrl,
      expect.objectContaining({ redirect: 'error', signal: expect.any(AbortSignal) }),
    );
    expect(new Set(snapshot.map(({ playlistId }) => playlistId)).size).toBe(10);
    for (let attempt = 0; attempt < 4; attempt++) expect(await channelReleases()).toEqual(snapshot);
  });
});
