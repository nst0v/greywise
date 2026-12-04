import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), allowed: vi.fn() }));
vi.mock('./network', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./network')>()),
  fetchMigrationBytes: mocks.fetch,
  assertCrawlAllowed: mocks.allowed,
}));

import { crawlLegacySitemap } from './crawl';

const root = 'https://greywiese.blog';
const sitemap = `${root}/sitemap.xml`;
const loc = (url: string) => `<loc>${url}</loc>`;
const map = (urls: string[], index = false) =>
  `<${index ? 'sitemapindex' : 'urlset'}>${urls.map(loc).join('')}</${index ? 'sitemapindex' : 'urlset'}>`;
let documents: Record<string, string>;
beforeEach(() => {
  vi.clearAllMocks();
  documents = {};
  mocks.allowed.mockResolvedValue(undefined);
  mocks.fetch.mockImplementation(async (url: string) => {
    if (!(url in documents)) throw new Error('Unexpected fetch');
    return Buffer.from(documents[url] ?? '');
  });
});
const article = (title = 'Песня после встречи') =>
  `<html><head><title>Страница</title></head><body><article><h1>${title}</h1><p>Собственный тестовый текст.</p></article></body></html>`;

describe('legacy sitemap crawler trust and resource boundaries', () => {
  it('traverses nested indexes once, deduplicates pages, and checks robots before every network fetch', async () => {
    const child = `${root}/posts.xml`;
    const page = `${root}/journal/song`;
    documents[sitemap] = map([child, child, sitemap], true);
    documents[child] = map([page, page]);
    documents[page] = article();
    const result = await crawlLegacySitemap(sitemap);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: page,
      url: page,
      slug: 'song',
      title: 'Песня после встречи',
      type: 'post',
      categories: [],
      tags: [],
    });
    expect(result.skipped).toEqual([]);
    expect(mocks.fetch.mock.calls.map((call) => call[0])).toEqual([sitemap, child, page]);
    expect(mocks.allowed.mock.calls.map((call) => call[0])).toEqual([sitemap, child, page]);
    for (let index = 0; index < 3; index++)
      expect(mocks.allowed.mock.invocationCallOrder[index]).toBeLessThan(
        mocks.fetch.mock.invocationCallOrder[index] ?? 0,
      );
  });

  it.each([
    'https://outside.invalid/sitemap.xml',
    'https://127.0.0.1/sitemap.xml',
    'http://greywiese.blog/sitemap.xml',
    'https://user:secret@greywiese.blog/sitemap.xml',
    'https://greywiese.blog:444/sitemap.xml',
  ])('does not fetch an unallowlisted initial sitemap %s', async (url) => {
    await expect(crawlLegacySitemap(url)).rejects.toThrow();
    expect(mocks.allowed).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'rejects external nested URLs in an index=%s before any external request',
    async (index) => {
      documents[sitemap] = map(['https://outside.invalid/private'], index);
      await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('Remote host is not allowed');
      expect(mocks.fetch).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    '<!DOCTYPE urlset SYSTEM "file:///etc/passwd">',
    '<!ENTITY secret SYSTEM "http://127.0.0.1/private">',
    '<!doctype urlset>',
  ])('refuses XML document declarations %s', async (declaration) => {
    documents[sitemap] = `${declaration}<urlset/>`;
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('Sitemap DTDs/entities are refused');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it('stops recursive sitemap expansion at fifty fetched documents', async () => {
    for (let index = 0; index <= 50; index++)
      documents[index === 0 ? sitemap : `${root}/${index}.xml`] = map(
        [`${root}/${index + 1}.xml`],
        true,
      );
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('Sitemap limit is 50');
    expect(mocks.fetch).toHaveBeenCalledTimes(50);
  });

  it('refuses more than five hundred unique page URLs before fetching pages', async () => {
    documents[sitemap] = map(Array.from({ length: 501 }, (_, index) => `${root}/post-${index}`));
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('Page limit is 500');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it('propagates robots denial before contacting a protected page', async () => {
    const page = `${root}/blocked`;
    documents[sitemap] = map([page]);
    mocks.allowed.mockImplementation(async (url: string) => {
      if (url === page) throw new Error('robots denied');
    });
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('robots denied');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps network failure visible rather than returning a silently incomplete export', async () => {
    mocks.fetch.mockRejectedValue(new Error('network unavailable'));
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow('network unavailable');
  });

  it.each([
    ['/course/song', '<main><h1>Курс о песне</h1><p>Текст</p></main>', 'course'],
    ['/courses/song', '<article><h1>Курс о песне</h1></article>', 'course'],
    ['/lesson', '<main data-pay-widget="enabled"><h1>Курс</h1></main>', 'course'],
    ['/lesson', '<article><h1>Курс</h1><div>getcourse</div></article>', 'course'],
    ['/journal/song', '<main><h1>Песня</h1></main>', 'post'],
  ])(
    'classifies existing course evidence in %s without inventing checkout data',
    async (path, html, type) => {
      const page = `${root}${path}`;
      documents[sitemap] = map([page]);
      documents[page] = html;
      const item = (await crawlLegacySitemap(sitemap)).items[0];
      expect(item?.type).toBe(type);
      expect(item?.checkoutUrl).toBeUndefined();
      expect(item?.courseData).toBeUndefined();
    },
  );

  it('prefers article content over surrounding main and records absent manual-export pages', async () => {
    const page = `${root}/journal/song`;
    const manual = `${root}/manual`;
    documents[sitemap] = map([page, manual]);
    documents[page] =
      '<main><h1>Чужой заголовок</h1><article><h1>Свой заголовок</h1><p>Текст статьи.</p></article></main>';
    documents[manual] = '<html><body><nav>Меню</nav></body></html>';
    const result = await crawlLegacySitemap(sitemap);
    expect(result.items[0]?.title).toBe('Свой заголовок');
    expect(result.items[0]?.html).not.toContain('Чужой заголовок');
    expect(result.skipped).toEqual([
      `${manual}: no article/main content; export this page manually`,
    ]);
  });

  it.each(['property="article:published_time"', 'name="datePublished"'])(
    'preserves an explicit validated publication timestamp from %s',
    async (attribute) => {
      const page = `${root}/journal/song`;
      documents[sitemap] = map([page]);
      documents[page] =
        `<html><head><title>Песня</title><meta ${attribute} content="2040-01-02T03:04:05Z"></head><body><main><p>Текст</p></main></body></html>`;
      expect((await crawlLegacySitemap(sitemap)).items[0]).toMatchObject({
        title: 'Песня',
        publishedAt: '2040-01-02T03:04:05Z',
      });
    },
  );

  it('transliterates a root page title only when its path has no slug', async () => {
    documents[sitemap] = map([`${root}/`]);
    documents[`${root}/`] = article('Песня');
    expect((await crawlLegacySitemap(sitemap)).items[0]?.slug).toBe('pesnya');
  });

  it.each([
    '<main><p>Без названия</p></main>',
    `<main><h1>${'а'.repeat(201)}</h1></main>`,
    '<main><h1>Песня</h1></main><meta name="datePublished" content="yesterday">',
  ])('refuses invalid archived metadata before returning an import item', async (html) => {
    const page = `${root}/journal/song`;
    documents[sitemap] = map([page]);
    documents[page] = html;
    await expect(crawlLegacySitemap(sitemap)).rejects.toThrow();
  });
});
