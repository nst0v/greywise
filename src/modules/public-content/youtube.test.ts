import { afterEach, describe, expect, it, vi } from 'vitest';

import { channelFeed, parseChannelFeed } from './youtube';

vi.mock('next/cache', () => ({ unstable_cache: (read: () => Promise<unknown>) => read }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }));

const owner = 'UC1cyGje-DRza7ei9M_oYHNA';
const entry = (id: string, channel = owner, date = '2026-01-03T19:00:00+00:00') => `
  <entry>
    <yt:channelId>${channel}</yt:channelId>
    <yt:videoId>${id}</yt:videoId>
    <title>Свет &amp; тень</title><published>${date}</published>
    <media:group><media:thumbnail url="https://invalid.example/"/></media:group>
  </entry>`;
const feed = (items: string, channel = owner) =>
  `<feed><yt:channelId>${channel}</yt:channelId>${items}</feed>`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Grey Wiese channel', () => {
  it('accepts the abbreviated feed ID and checks the full owner on every entry', () => {
    const items = [
      entry('shorts_1234'),
      entry('outside1234', 'UCother'),
      entry('missing1234', ''),
      entry('partial1234', owner.slice(2)),
      entry('twice_12345', owner + '</yt:channelId><yt:channelId>UCother'),
      entry('invalid123/'),
      entry('invalid1234', owner, 'later'),
      entry('shorts_1234'),
      entry('latest-1234', owner, '2026-01-03T18:00:00-03:00'),
    ].join('');
    const videos = parseChannelFeed(feed(items, owner.slice(2)));
    expect(videos?.map((row) => row.externalId)).toEqual(['latest-1234', 'shorts_1234']);
    expect(videos?.[0]?.title).toBe('Свет & тень');
    expect(JSON.stringify(videos)).not.toContain('invalid.example');
  });

  it('recognizes only a Shorts link belonging to this exact entry', () => {
    const item = (id: string, href: string) =>
      entry(id).replace('</entry>', `<link rel="alternate" href="${href}"/></entry>`);
    const url = 'https://www.youtube.com/shorts/shorts_1234';
    const items = [
      item('shorts_1234', url),
      item('another1234', url),
      item('foreign1234', 'https://invalid.example/shorts/foreign1234'),
      entry('without1234'),
    ];
    expect(parseChannelFeed(feed(items.join('')))?.map((video) => video.isShort)).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('distinguishes an empty channel from malformed or unrelated data', () => {
    expect(parseChannelFeed(feed(''))).toEqual([]);
    expect(parseChannelFeed(feed(entry('abcdefghijk'), 'UCother'))).toBeNull();
    expect(parseChannelFeed(feed(entry('abcdefghijk')).slice(0, -1))).toBeNull();
    expect(parseChannelFeed('<html/>')).toBeNull();
  });

  it('uses a fixed endpoint, no redirects and a bounded response', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(new Response(feed(entry('abcdefghijk'))))
      .mockResolvedValueOnce(new Response('unavailable', { status: 403 }))
      .mockResolvedValueOnce(new Response(feed(' '.repeat(512 * 1024))))
      .mockResolvedValueOnce(new Response('<html/>'))
      .mockRejectedValueOnce(new Error('timeout'));
    vi.stubGlobal('fetch', send);
    expect(await channelFeed()).toMatchObject([{ externalId: 'abcdefghijk' }]);
    expect(send).toHaveBeenCalledWith(
      'https://www.youtube.com/feeds/videos.xml?channel_id=' + owner,
      expect.objectContaining({ redirect: 'error', signal: expect.any(AbortSignal) }),
    );
    for (let attempt = 0; attempt < 4; attempt++) expect(await channelFeed()).toBeNull();
  });
});
