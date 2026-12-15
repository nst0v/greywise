import { beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({
  find: vi.fn<(input: Record<string, unknown>) => Promise<unknown>>(),
  findByID: vi.fn<(input: Record<string, unknown>) => Promise<unknown>>(),
  feed: vi.fn(),
  header: new Headers(),
  user: null as { id: number; roles: string[] } | null,
  level: 0,
  values: new Map<string, unknown>(),
  cache:
    vi.fn<
      (
        callback: () => Promise<unknown>,
        keys: string[],
        options: Record<string, unknown>,
      ) => () => Promise<unknown>
    >(),
}));
vi.mock('./youtube', () => ({ channelFeed: io.feed }));
vi.mock('next/cache', () => ({ unstable_cache: io.cache }));
vi.mock('next/headers', () => ({ headers: async () => io.header }));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: async () => ({ find: io.find, findByID: io.findByID }),
}));
vi.mock('@/modules/access/viewer', () => ({
  getContentViewer: async () => ({
    payload: { find: io.find, findByID: io.findByID },
    user: io.user,
    level: io.level,
  }),
}));
vi.mock('./stats', () => ({ getHomeCounts: async () => ({ users: 1234, tracks: 12, posts: 8 }) }));

import {
  getBlogComparison,
  getCategories,
  getContentDetail,
  getContentList,
  getGalleryItems,
  getHomeFilm,
  getHomeReels,
  getHomeStats,
  getPageLayout,
  listContentPaths,
  moreVideos,
  savedPosts,
  toPublicContent,
} from './service';

type Data = Record<string, unknown>;
const photo = { id: 90, filename: 'public.webp', alt: 'Світло', focalX: 20, focalY: 40 };
const privatePhoto = {
  id: 91,
  filename: 'private-original.webp',
  collection: 'privateMedia',
  url: '/api/privateMedia/file/private-original.webp',
};
const body = {
  root: {
    type: 'root',
    children: [
      { type: 'paragraph', children: [{ type: 'text', text: 'Текст для чтения' }] },
      { type: 'upload', relationTo: 'privateMedia', value: privatePhoto },
      {
        type: 'link',
        fields: { url: 'javascript:alert(1)' },
        children: [{ type: 'text', text: 'Ссылка' }],
      },
    ],
  },
};
const summary = { id: 7, title: 'Письмо', slug: 'letter', minLevel: 0 };
const page = (docs: Data[], extra: Data = {}) => ({
  docs,
  page: 1,
  totalDocs: docs.length,
  totalPages: 1,
  hasNextPage: false,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  io.values.clear();
  io.header = new Headers();
  io.feed.mockResolvedValue([
    {
      title: 'Clip',
      isShort: true,
      externalId: 'abc-123_456',
      publishedAt: '2026-01-03T19:00:00Z',
    },
  ]);
  io.user = null;
  io.level = 0;
  io.find.mockResolvedValue(page([summary]));
  io.findByID.mockResolvedValue({ ...summary, body });
  io.cache.mockImplementation((callback, keys) => async () => {
    const key = JSON.stringify(keys);
    if (!io.values.has(key)) io.values.set(key, await callback());
    return io.values.get(key);
  });
});

describe('public content projections', () => {
  it('reserves the same public photo in post lists and the reader without copying upload metadata', async () => {
    const cover = {
      ...photo,
      width: 900,
      height: 1600,
      mimeType: 'image/webp',
      uploadedBy: null,
      url: 'https://storage.invalid/original.webp',
    };
    const expected = {
      src: '/api/media/file/public.webp',
      alt: photo.alt,
      focalPoint: { x: 20, y: 40 },
      width: 900,
      height: 1600,
    };
    io.find.mockResolvedValue(page([{ ...summary, cover }]));
    io.findByID.mockResolvedValueOnce({ ...summary, body, cover });
    expect((await getContentList('posts', 'uk')).docs[0]?.cover).toEqual(expected);
    expect((await getContentDetail('posts', 'letter', 'uk'))?.cover).toEqual(expected);
    expect(toPublicContent({ cover }, 'albums', 'uk').cover).not.toHaveProperty('width');
  });
  it('uses the displayed orientation of a phone photo after EXIF rotation', () => {
    const cover = {
      ...photo,
      width: 4032,
      height: 3024,
      sizes: { hero: { width: 1440, height: 1920 } },
    };
    expect(toPublicContent({ ...summary, cover }, 'posts', 'uk').cover).toMatchObject({
      width: 1440,
      height: 1920,
    });
  });
  it('falls back to the local title when an image description is missing in this language', () => {
    const post = { ...summary, title: 'Підвіконня', cover: { ...photo, alt: null } };
    expect(toPublicContent(post, 'posts', 'uk').cover?.alt).toBe(post.title);
  });
  it.each([
    privatePhoto,
    { ...photo, filename: undefined },
    { ...photo, filename: '   ' },
    { ...photo, filename: 'clip.mp4' },
    { ...photo, mimeType: 'video/webm' },
    { ...photo, mimeType: 'image/svg+xml' },
    { ...photo, collection: 'fanUploads' },
    { ...photo, uploadedBy: 23 },
    { ...photo, uploadedBy: { id: 23 } },
  ])('skips non-editorial and unavailable covers on posts (%j)', (cover) => {
    expect(
      toPublicContent({ ...summary, cover, poster: photo }, 'posts', 'ru').cover,
    ).toBeUndefined();
  });
  it.each([
    [1200, undefined],
    [null, 100],
    [0, 100],
    [1200, -900],
    [1.5, 800],
    [800, Infinity],
  ])('keeps legacy photos without unpaired or invalid dimensions (%s, %s)', (width, height) => {
    const cover = { ...photo, width, height };
    const result = toPublicContent({ ...summary, cover }, 'posts', 'uk').cover;
    expect(result?.src).toBe('/api/media/file/public.webp');
    expect(result).not.toHaveProperty('width');
    expect(result).not.toHaveProperty('height');
  });
  it('uses explicit fields and never returns original files, credentials or unsafe rich-text links', () => {
    const projected = toPublicContent(
      {
        ...summary,
        caption: 'Подпись',
        description: body,
        promise: 'Попробовать голос',
        poster: photo,
        email: 'private@example.invalid',
        password: 'private-password',
        internalNotes: 'private-note',
        file: privatePhoto,
        body,
        transcript: body,
        lyrics: body,
        blurhash: 'blur',
        category: { id: 3, title: 'Записки', slug: 'notes', secret: 'private-note' },
        links: [
          { platform: 'home', url: '/music' },
          { platform: 'bad', url: 'javascript:alert(1)' },
        ],
        album: { id: 4, title: 'Альбом', slug: 'album', secret: 'private-note' },
        provider: 'vk',
        externalId: 'public-clip',
        chapters: [{ title: 'Начало' }, { title: 'Дальше', startsAt: 12 }],
        episodes: [
          {
            title: 'Первые звуки',
            summary: 'Начинаем',
            cover: photo,
            releaseDate: '2040-01-01',
            body,
            isFreePreview: true,
          },
        ],
        stats: [{ value: '12', label: 'Песен' }],
        audienceChecklist: [{ id: 'listen', text: 'Слушать' }],
        outcomes: [{ text: 'Спеть' }],
        faqItems: [{ question: 'Когда?', answer: body }],
        reels: [
          { title: 'Открытый', url: '/watch/clip', poster: photo },
          { title: 'Закрытый', minLevel: 1, url: 'https://private.invalid/video' },
        ],
        layout: [{ blockType: 'image', image: privatePhoto, secret: 'private-note' }],
        minLevelDiscount: 2,
        nativeCheckoutEnabled: true,
        durationLabel: '8 минут',
      },
      'courses',
      'uk',
    );
    expect(projected.subtitle).toBe('Попробовать голос');
    expect(projected.audience).toEqual([{ id: 'listen', text: 'Слушать' }]);
    expect(projected.description).toContain('Текст для чтения');
    expect(projected.cover?.src).toBe('/api/media/file/public.webp');
    expect(projected.links).toEqual([{ label: 'home', href: '/music' }]);
    expect(projected.faqs[0]?.answer).toContain('Текст для чтения');
    expect(toPublicContent({ ...summary, description: body }, 'albums', 'ru').body).toBeDefined();
    expect(projected.chapters.map((chapter) => chapter.startsAt)).toEqual([0, 12]);
    expect(projected.episodes[0]).toMatchObject({ number: 0, isFreePreview: true });
    expect(projected.reels[1]?.url).toBeUndefined();
    const serialized = JSON.stringify(projected);
    for (const secret of [
      'private-original',
      'private@example',
      'private-password',
      'private-note',
      'javascript:',
      'private.invalid',
    ])
      expect(serialized).not.toContain(secret);
    expect(toPublicContent(null, 'posts', 'ru')).toMatchObject({
      id: 0,
      title: '',
      slug: '',
      minLevelDiscount: 0,
    });
    expect(
      toPublicContent(
        { caption: 'Подпись', provider: 'rtmp', category: 0, album: 0 },
        'videos',
        'ru',
      ),
    ).toMatchObject({
      title: 'Подпись',
      provider: undefined,
      category: undefined,
      album: undefined,
    });
  });
  it.each(['tracks', 'galleryItems'] as const)(
    'inherits the parent level for %s and strips every protected field',
    (collection) => {
      const source = {
        ...summary,
        minLevel: 1,
        album: { id: 4, slug: 'paid', minLevel: 3 },
        body,
        transcript: body,
        lyrics: body,
        episodes: [{ body }],
        chapters: [{ startsAt: 5 }],
        layout: [{ blockType: 'richText', body }],
        provider: 'file',
        externalId: 'protected-id',
      };
      for (const [level, userId, gate] of [
        [0, undefined, 'teaser'],
        [2, 11, 'upsell'],
        [3, 11, 'granted'],
      ] as const) {
        const projected = toPublicContent(source, collection, 'ru', level, userId);
        expect(projected.gate).toBe(gate);
        expect(projected.minLevel).toBe(3);
        if (gate === 'granted') expect(projected.body).toBeDefined();
        else {
          expect(projected.body).toBeUndefined();
          expect(projected.transcript).toBeUndefined();
          expect(projected.lyrics).toBeUndefined();
          expect(projected.chapters).toEqual([]);
          expect(projected.layout).toEqual([]);
          expect(projected.episodes[0]?.body).toBeUndefined();
          expect(projected.externalId).toBeUndefined();
        }
      }
    },
  );
  it('builds maps with exact coordinates or an encoded venue query, without an external redirect', () => {
    expect(toPublicContent({ ...summary, lat: 0, lng: 0 }, 'events', 'ru').mapUrl).toContain(
      'query=0%2C0',
    );
    const address = toPublicContent(
      { ...summary, venue: 'Зал & музыка', city: 'Київ' },
      'events',
      'uk',
    ).mapUrl;
    expect(address && new URL(address).hostname).toBe('www.google.com');
    expect(address && new URL(address).searchParams.get('query')).toBe('Зал & музыка Київ');
    expect(toPublicContent(summary, 'posts', 'ru').mapUrl).toBeUndefined();
  });
});

describe('public list caches and publication boundaries', () => {
  it('reads only a published course comparison and rechecks access after the cached summary', async () => {
    const source = { ...summary, legacyId: 'greywiese.blog:root-course' };
    io.find.mockResolvedValueOnce(page([source]));
    const list = await getContentList('courses', 'uk');
    expect(list.docs[0]?.tariffs).toEqual([]);
    const comparison = { ...source, tariffs: [{ name: 'Груповий', photo }] };
    io.find.mockResolvedValueOnce(page([comparison]));
    expect((await getBlogComparison(list, 'uk'))?.tariffs[0]?.name).toBe('Груповий');
    expect(io.find).toHaveBeenLastCalledWith(
      expect.objectContaining({
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: false,
        depth: 1,
        limit: 1,
        select: expect.objectContaining({ tariffs: true }),
      }),
    );
    expect(JSON.stringify(io.find.mock.calls.at(-1))).toContain('publishedAt');
    expect(JSON.stringify(io.find.mock.calls.at(-1))).not.toContain('episodes');
    io.find.mockResolvedValueOnce(page([{ ...comparison, minLevel: 2 }]));
    expect(await getBlogComparison(list, 'uk')).toBeNull();
    io.find.mockResolvedValueOnce(page([]));
    expect(await getBlogComparison(list, 'uk')).toBeNull();
    io.find.mockClear();
    expect(
      await getBlogComparison(
        { ...list, docs: list.docs.map((doc) => ({ ...doc, gate: 'teaser' })) },
        'uk',
      ),
    ).toBeNull();
    expect(io.find).not.toHaveBeenCalled();
  });

  it('shares only guest-safe summary data, then derives each viewer gate outside the cache', async () => {
    io.find.mockResolvedValue(
      page([{ ...summary, minLevel: 2, body, externalId: 'never-cache-this' }]),
    );
    const guest = await getContentList('posts', 'ru');
    expect(guest.docs[0]?.gate).toBe('teaser');
    io.user = { id: 11, roles: ['fan', 'vip'] };
    io.level = 2;
    const vip = await getContentList('posts', 'ru');
    expect(vip.docs[0]?.gate).toBe('granted');
    expect(vip.docs[0]?.body).toBeUndefined();
    expect(JSON.stringify([...io.values.values()])).not.toContain('never-cache-this');
    expect(io.find).toHaveBeenCalledOnce();
    expect(io.cache.mock.calls[0]?.[1]).toEqual(['public-content', 'posts', 'ru', '{"page":1}']);
    expect(io.cache.mock.calls[0]?.[2]).toEqual({
      tags: ['public-content', 'content:posts'],
      revalidate: 60,
    });
    await getContentList('posts', 'uk');
    expect(io.find).toHaveBeenCalledTimes(2);
  });
  it.each(['pinned', 'recent', 'vip'] as const)(
    'limits the %s home selection before projection',
    async (homePosts) => {
      await getContentList('posts', 'uk', { homePosts });
      const query = io.find.mock.calls[0]?.[0];
      expect(query).toMatchObject({
        locale: 'uk',
        fallbackLocale: false,
        limit: homePosts === 'recent' ? 4 : 1,
        sort: homePosts === 'vip' ? ['-pinned', '-publishedAt'] : ['-publishedAt', '-id'],
        where: {
          and: expect.arrayContaining([
            { minLevel: homePosts === 'vip' ? { greater_than: 0 } : { equals: 0 } },
            { title: { exists: true } },
            { slug: { exists: true } },
          ]),
        },
      });
      const filters = JSON.stringify(query?.where);
      expect(filters.includes('pinned')).toBe(homePosts === 'pinned');
      expect(filters).toContain('publishedAt');
      expect(filters).toContain('published');
      expect(query?.select).not.toHaveProperty('body');
    },
  );

  it('bounds pagination and search and applies category, tag, city and album filters', async () => {
    await getContentList('posts', 'ru', {
      page: 20000,
      q: 'a'.repeat(150),
      category: 'notes',
      tag: 'voice',
      city: 'Київ',
      album: 9,
    });
    const query = io.find.mock.calls[0]?.[0];
    expect(query).toMatchObject({
      page: 10000,
      limit: 18,
      fallbackLocale: false,
      sort: ['-pinned', '-publishedAt'],
    });
    const where = JSON.stringify(query?.where);
    expect(where).toContain('published');
    expect(where).toContain('publishedAt');
    expect(where).toContain('a'.repeat(100));
    expect(where).not.toContain('a'.repeat(101));
    for (const filter of ['category.slug', 'tags.text', 'city', 'album', 'excerpt'])
      expect(where).toContain(filter);
    expect(query?.select).not.toHaveProperty('body');
    await getContentList('videos', 'ru', { page: -1, q: 'clip' });
    expect(io.find.mock.calls.at(-1)?.[0].page).toBe(1);
    expect(JSON.stringify(io.find.mock.calls.at(-1)?.[0].where)).not.toContain('excerpt');
  });
  it.each([
    ['tracks', false, 'position'],
    ['albums', false, '-publishedAt'],
    ['events', false, 'startsAt'],
    ['events', true, '-startsAt'],
  ] as const)('keeps %s publication/ordering correct (past=%s)', async (collection, past, sort) => {
    await getContentList(collection, 'ru', { past });
    const query = io.find.mock.calls[0]?.[0];
    expect(query?.sort).toBe(sort);
    const where = JSON.stringify(query?.where);
    if (collection === 'tracks') {
      expect(where).toContain('album._status');
      expect(where).toContain('album.publishedAt');
      expect(where).toContain('album.isPublished');
    } else if (collection === 'albums') {
      expect(where).toContain('isPublished');
      expect(query?.where).toMatchObject({
        and: expect.arrayContaining([{ demo: { not_equals: true } }]),
      });
    } else expect(where).toContain(past ? 'less_than' : 'greater_than_equal');
  });
  it('omits empty translated summaries but retains caption-only gallery rows', async () => {
    io.find.mockResolvedValue(
      page([{ id: 1, title: '', slug: 'x' }, { id: 2, title: 'x', slug: '' }, summary], {
        page: undefined,
      }),
    );
    expect((await getContentList('posts', 'uk')).docs.map((doc) => doc.id)).toEqual([7]);
    expect((await getContentList('galleryItems', 'uk')).docs).toHaveLength(3);
  });
});

describe('detail access and editable page layouts', () => {
  it('fetches protected summaries without reading the full body and builds encoded sibling links', async () => {
    io.find.mockResolvedValue(page([{ ...summary, minLevel: 2 }]));
    io.findByID.mockResolvedValue({
      slug: 'інший/текст',
      album: { slug: 'альбом' },
      privateFile: privatePhoto,
    });
    const result = await getContentDetail('tracks', 'letter', 'ru');
    expect(result?.gate).toBe('teaser');
    expect(result?.body).toBeUndefined();
    expect(io.findByID).toHaveBeenCalledOnce();
    expect(io.findByID.mock.calls[0]?.[0]).toMatchObject({
      locale: 'uk',
      overrideAccess: true,
      select: { slug: true, album: true },
    });
    expect(result?.alternates.uk).toBe(
      `/music/${encodeURIComponent('альбом')}/${encodeURIComponent('інший/текст')}`,
    );
    expect(JSON.stringify(io.find.mock.calls[0]?.[0].where)).toContain('album.isPublished');
  });
  it('reads an unlocked body with the user access rules and handles an absent opposite translation', async () => {
    io.user = { id: 11, roles: ['fan'] };
    io.findByID.mockResolvedValueOnce({ ...summary, body }).mockResolvedValueOnce({ slug: '' });
    const result = await getContentDetail('posts', 'letter', 'uk');
    expect(result?.body).toBeDefined();
    expect(result?.alternates).toEqual({ uk: '/journal/letter' });
    expect(io.findByID.mock.calls[0]?.[0]).toMatchObject({
      user: io.user,
      overrideAccess: false,
      locale: 'uk',
      depth: 2,
    });
    expect(io.findByID.mock.calls[1]?.[0].locale).toBe('ru');
    io.find.mockResolvedValue(page([]));
    expect(await getContentDetail('posts', 'missing', 'ru')).toBeNull();
  });
  it.each([
    ['artist', true],
    ['moderator', true],
    ['fan', false],
  ] as const)('requires a staff identity for preview (%s)', async (role, draft) => {
    io.header = new Headers({ 'x-content-preview': '1' });
    io.user = { id: 11, roles: [role] };
    io.find.mockResolvedValue(
      page([{ layout: [{ blockType: 'hero', title: 'Черновик', secret: 'hidden' }] }]),
    );
    expect(await getPageLayout('about', 'uk')).toEqual([
      { blockType: 'hero', title: 'Черновик', image: undefined },
    ]);
    expect(io.find.mock.calls[0]?.[0]).toMatchObject({
      collection: 'pages',
      draft,
      overrideAccess: false,
      user: io.user,
    });
    expect(JSON.stringify(io.find.mock.calls[0]?.[0].where).includes('published')).toBe(!draft);
  });
  it('keeps gallery page projections inherited from the parent and strips private originals', async () => {
    io.find.mockResolvedValue(
      page(
        [
          { id: 4, caption: 'Кадр', minLevel: undefined, photo: privatePhoto },
          { id: 5, caption: 'Иной', minLevel: 3 },
        ],
        { page: undefined },
      ),
    );
    const gallery = await getGalleryItems(8, 'ru', 3, 2);
    expect(gallery.page).toBe(1);
    expect(gallery.docs.map((doc) => doc.minLevel)).toEqual([2, 3]);
    expect(gallery.docs.map((doc) => doc.slug)).toEqual(['4', '5']);
    expect(gallery.docs.every((doc) => doc.gate === 'teaser')).toBe(true);
    expect(JSON.stringify(gallery)).not.toContain('private-original');
    expect(io.find.mock.calls[0]?.[0]).toMatchObject({ page: 3, limit: 30, depth: 0 });
    io.user = { id: 11, roles: ['vip'] };
    io.level = 3;
    io.find.mockResolvedValue(page([{ ...summary, minLevel: 1 }], { page: 2 }));
    expect((await getGalleryItems(8, 'uk', 2)).docs[0]?.gate).toBe('granted');
  });
});

describe('videos from the artist channel', () => {
  const localClip = {
    ...summary,
    externalId: 'abc-123_456',
    provider: 'youtube',
    _status: 'published',
  };

  it('only serves verified feed IDs, including on direct links and alternate locale URLs', async () => {
    io.find.mockResolvedValue(page([]));
    const list = await getContentList('videos', 'ru', { q: 'clIP' });
    expect(list.docs.map((doc) => doc.pathname)).toEqual(['/watch/yt_abc-123_456']);
    expect(io.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'videos',
        trash: true,
        where: {
          and: [{ provider: { equals: 'youtube' } }, { externalId: { in: ['abc-123_456'] } }],
        },
      }),
    );
    expect((await getContentList('videos', 'ru', { page: 2 })).docs).toEqual([]);
    expect((await getContentList('videos', 'ru', { q: 'other' })).docs).toEqual([]);
    const doc = await getContentDetail('videos', 'yt_abc-123_456', 'uk');
    expect(doc?.alternates.ru).toBe('/watch/yt_abc-123_456');
    expect(doc?.cover).toMatchObject({
      src: 'https://i.ytimg.com/vi/abc-123_456/maxresdefault.jpg',
      fallbackSrc: 'https://i.ytimg.com/vi/abc-123_456/hqdefault.jpg',
    });
    expect(doc?.isShort).toBe(true);
    expect(doc?.provider).toBe('youtube');
    expect(await getContentDetail('videos', 'yt_dQw4w9WgXcQ', 'ru')).toBeNull();
    expect(await getContentDetail('videos', 'demo-vlog-1', 'ru')).toBeNull();
    expect(io.findByID).not.toHaveBeenCalled();
  });

  it('filters both formats and keeps an artist-supplied poster on the detail page', async () => {
    io.find.mockResolvedValue(page([{ ...localClip, poster: photo }]));
    io.feed.mockResolvedValue([
      { externalId: localClip.externalId, title: 'Clip', isShort: true },
      { externalId: 'vlog1234567', title: 'Episode', isShort: false },
    ]);
    const shorts = await getContentList('videos', 'ru', { videoKind: 'shorts' });
    expect(shorts.docs.map((video) => video.slug)).toEqual(['letter']);
    const episodes = await getContentList('videos', 'ru', { videoKind: 'episodes' });
    expect(episodes.docs.map((video) => video.slug)).toEqual(['yt_vlog1234567']);
    io.findByID.mockResolvedValueOnce({ ...localClip, poster: photo });
    const detail = await getContentDetail('videos', 'letter', 'ru');
    expect(detail?.cover?.src).toContain('public.webp');
    expect(detail?.cover?.fallbackSrc).toBeUndefined();
    expect(detail?.isShort).toBe(true);
  });

  it('continues in channel order without the current video or locked entries', async () => {
    io.find.mockResolvedValue(page([{ ...localClip, minLevel: 1 }]));
    io.feed.mockResolvedValue([
      { externalId: 'vlog1234567', title: 'First' },
      { externalId: 'vlog1234568', title: 'Current' },
      { externalId: localClip.externalId, title: 'VIP' },
      { externalId: 'vlog1234569', title: 'Last' },
    ]);
    const next = await moreVideos('uk', 'yt_vlog1234568');
    expect(next.map((video) => video.title)).toEqual(['Last', 'First']);
    expect(JSON.stringify(next)).not.toContain(localClip.externalId);
    expect(io.find).toHaveBeenCalledTimes(1);
  });

  it('never falls back to arbitrary CMS records when YouTube is unavailable', async () => {
    io.feed.mockResolvedValue(null);
    expect(await getContentList('videos', 'ru')).toMatchObject({ docs: [], unavailable: true });
    expect(await getContentDetail('videos', 'letter', 'ru')).toBeNull();
    expect(io.find).not.toHaveBeenCalled();
  });

  it.each([
    { _status: 'draft' },
    { deletedAt: '2020-04-04' },
    { publishedAt: '2999-01-01' },
    { slug: '' },
  ])('does not republish a hidden CMS match (%s)', async (fields) => {
    io.find.mockResolvedValue(page([{ ...localClip, ...fields }]));
    expect((await getContentList('videos', 'ru')).docs).toEqual([]);
    expect(await getContentDetail('videos', 'yt_abc-123_456', 'ru')).toBeNull();
    expect(await getContentDetail('videos', 'letter', 'ru')).toBeNull();
  });

  it('uses the CMS gate and slug for a matched video and rechecks the full result', async () => {
    const vip = { ...localClip, minLevel: 2 };
    io.find.mockResolvedValue(page([vip]));
    io.findByID.mockResolvedValue({ slug: 'pysmo' });
    const guest = await getContentList('videos', 'ru');
    expect(guest.docs[0]).toMatchObject({ gate: 'teaser', pathname: '/watch/letter' });
    expect(JSON.stringify(guest)).not.toContain('abc-123_456');
    expect(await getContentDetail('videos', 'yt_abc-123_456', 'ru')).toBeNull();
    expect((await getContentDetail('videos', 'letter', 'ru'))?.externalId).toBeUndefined();
    io.user = { id: 42, roles: ['fan'] };
    io.level = 2;
    io.findByID.mockResolvedValueOnce(vip);
    expect(await getContentDetail('videos', 'letter', 'ru')).toMatchObject({
      gate: 'granted',
      id: 7,
      provider: 'youtube',
      externalId: 'abc-123_456',
    });
    expect(io.findByID).toHaveBeenCalledWith(
      expect.objectContaining({ user: io.user, overrideAccess: false }),
    );
    for (const changed of [
      { provider: 'vk' },
      { provider: 'file' },
      { externalId: 'dQw4w9WgXcQ' },
    ]) {
      io.findByID.mockResolvedValueOnce({ ...vip, ...changed });
      expect(await getContentDetail('videos', 'letter', 'ru')).toBeNull();
    }
  });
});

describe('public home and sitemap source filtering', () => {
  it('selects only publishable localized paths, scans all pages and excludes orphan tracks', async () => {
    io.find.mockImplementation(async ({ collection, page: number }) =>
      page(
        [
          {
            id: 1,
            title: 'Title',
            slug: `${String(collection)}-${String(number)}`,
            album: collection === 'tracks' ? { slug: 'album' } : undefined,
          },
          { id: 2, title: '', slug: 'missing-title' },
          { id: 3, title: 'Title', slug: '' },
          ...(collection === 'tracks' ? [{ id: 4, title: 'Orphan', slug: 'orphan' }] : []),
        ],
        { hasNextPage: collection === 'posts' && number === 1 },
      ),
    );
    const paths = await listContentPaths('uk');
    expect(paths).toHaveLength(9);
    expect(paths.filter(({ pathname }) => pathname.startsWith('/watch/'))).toEqual([
      { pathname: '/watch/yt_abc-123_456', updatedAt: '2026-01-03T19:00:00Z' },
    ]);
    expect(paths.every((path) => path.pathname.startsWith('/'))).toBe(true);
    expect(paths.some((path) => path.pathname.endsWith('/orphan'))).toBe(false);
    expect(paths.filter((path) => path.pathname.startsWith('/journal/'))).toHaveLength(2);
    for (const [input] of io.find.mock.calls)
      expect(input).toMatchObject({
        locale: 'uk',
        fallbackLocale: false,
        overrideAccess: input.collection === 'videos',
        limit: 100,
      });
  });
  it('uses public film images only, with poster/media and caption/alt fallbacks', async () => {
    io.find.mockImplementation(async ({ collection }) =>
      page(
        collection === 'fanUploads'
          ? [
              { poster: photo, caption: 'Подпись' },
              { media: { ...photo, filename: 'fallback.webp' } },
              { poster: privatePhoto },
            ]
          : [
              { photo: { relationTo: 'privateMedia', value: privatePhoto } },
              { photo: { relationTo: 'media', value: photo } },
              { photo: { relationTo: 'media', value: { id: 0 } } },
            ],
      ),
    );
    const film = await getHomeFilm('uk');
    expect(film.map((item) => item.src)).toEqual([
      '/api/media/file/public.webp',
      '/api/media/file/public.webp',
      '/api/media/file/fallback.webp',
    ]);
    expect(film.map((item) => item.caption)).toEqual(['Світло', 'Подпись', 'Світло']);
    expect(film[0]?.image).toMatchObject({ focalPoint: { x: 20, y: 40 }, alt: 'Світло' });
    expect(JSON.stringify(film)).not.toContain('private-original');
  });
  it('keeps privileged reels off the homepage and formats the same public counts independently', async () => {
    io.find.mockResolvedValue(
      page([
        {
          title: 'Public',
          platform: 'instagram',
          url: 'https://example.invalid/reel',
          poster: photo,
        },
        { title: 'Also public', platform: 'youtube', minLevel: 0, url: '/watch/clip' },
        {
          title: 'Private',
          platform: 'youtube',
          minLevel: 1,
          url: 'https://private.invalid/secret',
        },
      ]),
    );
    const reels = await getHomeReels('uk');
    expect(reels).toHaveLength(2);
    expect(JSON.stringify(reels)).not.toContain('private.invalid');
    const russian = await getHomeStats('ru');
    const ukrainian = await getHomeStats('uk');
    expect(russian.map((stat) => stat.value)).toEqual(ukrainian.map((stat) => stat.value));
    expect(russian[0]?.label).not.toBe(ukrainian[0]?.label);
  });
});

it.each(['ru', 'uk'] as const)(
  'keeps %s journal categories with a complete localized label and slug',
  async (locale) => {
    io.find.mockResolvedValue(page([{ id: 2, title: 'Editorial category', slug: 'notes' }]));
    expect(await getCategories(locale)).toEqual([
      { id: 2, title: 'Editorial category', slug: 'notes' },
    ]);
    expect(io.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'postCategories',
        locale,
        fallbackLocale: false,
        overrideAccess: false,
        where: { and: [{ title: { exists: true } }, { slug: { exists: true } }] },
      }),
    );
  },
);

describe('personal blog navigation', () => {
  it('preserves authored blocks and honours an explicit layout on demo and real pages', async () => {
    for (const [demo, homePresentation, expected] of [
      [true, null, 0],
      [true, 'blocks', 1],
      [false, 'feed', 0],
      [false, null, 1],
    ] as const) {
      io.find.mockResolvedValue(
        page([{ demo, homePresentation, layout: [{ blockType: 'hero', title: 'Запись' }] }]),
      );
      expect(await getPageLayout('home', 'ru')).toHaveLength(expected);
    }
  });
  it('keeps personal post bookmarks separate from other readers and the shared index', async () => {
    expect((await savedPosts('uk')).docs).toEqual([]);
    expect(io.find).not.toHaveBeenCalled();
    io.user = { id: 112, roles: ['fan'] };
    io.find
      .mockResolvedValueOnce(page([{ targetId: 12 }, { targetId: 7 }]))
      .mockResolvedValueOnce(page([summary, { ...summary, id: 12 }]));
    const items = await savedPosts('uk');
    expect(io.find.mock.calls[0]?.[0]).toMatchObject({
      collection: 'favorites',
      overrideAccess: false,
      where: { user: { equals: 112 }, targetCollection: { equals: 'posts' } },
    });
    expect(io.find.mock.calls[1]?.[0]).toMatchObject({
      collection: 'posts',
      locale: 'uk',
      overrideAccess: false,
    });
    expect(items.docs.map((doc) => doc.id)).toEqual([12, 7]);
    expect(io.cache).not.toHaveBeenCalled();
  });
  it('separates the post series and formats in both the SQL predicate and public cache', async () => {
    await getContentList('posts', 'ru', { format: 'personal' });
    await getContentList('posts', 'ru', { series: 'stories' });
    expect(io.find).toHaveBeenCalledTimes(2);
    expect(io.find.mock.calls[0]?.[0].where).toMatchObject({
      and: expect.arrayContaining([{ format: { equals: 'personal' } }]),
    });
    expect(io.find.mock.calls[1]?.[0].where).toMatchObject({
      and: expect.arrayContaining([{ series: { equals: 'stories' } }]),
    });
  });
});
