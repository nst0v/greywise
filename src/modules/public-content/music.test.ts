import { readFile } from 'node:fs/promises';

import sharp from 'sharp';
import { beforeEach, expect, it, vi } from 'vitest';

import { musicCatalog } from './music';
import { channelReleases } from './youtube-releases';
import snapshot from './youtube-releases.json';

vi.mock('./youtube-releases', () => ({ channelReleases: vi.fn() }));
vi.mock('./service', () => ({
  getContentList: async (_localeKey: string, _locale: string, { page = 1 }: { page?: number }) => ({
    page,
    docs: page === 1 ? [{ id: 12, gate: 'teaser' }] : [],
    totalPages: 1,
    totalDocs: 1,
    hasNextPage: false,
  }),
}));

beforeEach(() => {
  vi.mocked(channelReleases).mockResolvedValue(snapshot);
});

it('preserves release order, track / playlist pairs and independent CMS access', async () => {
  const { docs, releases } = await musicCatalog('uk', {});
  expect(docs).toEqual([{ id: 12, gate: 'teaser' }]);
  expect(releases.map((release) => release.title)).toEqual(snapshot.map(({ title }) => title));
  for (const [index, release] of releases.entries()) {
    const source = snapshot[index];
    expect(release.href).toBe(
      `https://www.youtube.com/watch?v=${source?.videoId}&list=${source?.playlistId}`,
    );
    expect(release.embed).toContain(
      `https://www.youtube-nocookie.com/embed/${source?.videoId}?list=${source?.playlistId}&`,
    );
    expect(release.src).toBe(`/music/${source?.playlistId}.webp`);
    const file = await readFile('public' + release.src);
    expect(await sharp(file).metadata()).toMatchObject({ format: 'webp', width: 640, height: 640 });
  }
});

it('uses the playlist image with a matching fallback even for a newly released song', async () => {
  const current = snapshot[0];
  if (!current) throw new Error('Empty catalogue');
  const coverUrl = `https://i9.ytimg.com/s_p/${current.playlistId}/sddefault.jpg?sqp=abc`;
  const playlistId = 'OLAK5uy_' + 'a'.repeat(33);
  vi.mocked(channelReleases).mockResolvedValue([
    { ...current, coverUrl },
    { ...current, playlistId, coverUrl: coverUrl.replace(current.playlistId, playlistId) },
  ]);
  const { releases } = await musicCatalog('ru', {});
  expect(releases[0]).toMatchObject({
    src: coverUrl,
    fallbackSrc: `/music/${current.playlistId}.webp`,
  });
  expect(releases[1]?.fallbackSrc).toBe(
    `https://i.ytimg.com/vi/${current.videoId}/maxresdefault.jpg`,
  );
});

it('filters before pagination and never repeats the channel list on later pages', async () => {
  const list = await musicCatalog('ru', { q: '  QUEEN ' });
  expect(list.releases.map(({ title }) => title)).toEqual(['Fashion Queen']);
  const many = Array.from({ length: 21 }, (_, index) => ({
    title: String(index),
    videoId: String(index).padStart(11, '0'),
    playlistId: 'OLAK5uy_' + String(index).padStart(33, '0'),
  }));
  vi.mocked(channelReleases).mockResolvedValue(many);
  const first = await musicCatalog('uk', { page: 1 });
  const second = await musicCatalog('uk', { page: 2 });
  expect(first).toMatchObject({ totalPages: 2, totalDocs: 22, hasNextPage: true });
  expect(first.releases).toHaveLength(20);
  expect(second).toMatchObject({ hasNextPage: false, docs: [] });
  expect(second.releases.map(({ title }) => title)).toEqual(['20']);
  expect((await musicCatalog('uk', { page: 3 })).releases).toEqual([]);
});
