import { describe, expect, it, vi } from 'vitest';

import { convertLegacyHtml } from './html';
import { importLegacyContent } from './importer';
import { isPublicAddress, robotsAllows, validateRemoteUrl } from './network';
import { readSavedReference } from './reference';
import { legacyItemSchema, legacyRedirects, readLegacyExport } from './source';

const item = legacyItemSchema.parse({
  id: 12,
  type: 'post',
  url: 'https://greywiese.blog/first/',
  slug: 'first',
  title: 'Первая запись',
  html: '<h2>Начало</h2><p>Текст</p>',
  publishedAt: '2021-02-03T10:00:00Z',
});

describe('legacy migration trust boundaries and conversion', () => {
  it('reads WordPress CDATA, terms, original slug and UTC publication date', () => {
    const source = readLegacyExport(
      '<rss><channel><item><title>Запись &amp; музыка</title><link>https://www.greywiese.blog/old/</link><wp:post_id>7</wp:post_id><wp:post_type>post</wp:post_type><wp:post_name>old</wp:post_name><wp:post_date_gmt>2020-03-04 15:00:00</wp:post_date_gmt><content:encoded><![CDATA[<h2>История</h2><p>Текст</p>]]></content:encoded><category domain="category">Личное</category><category domain="post_tag">Песня</category></item><item><wp:post_type>attachment</wp:post_type><link>https://www.greywiese.blog/media/a.jpg</link></item></channel></rss>',
    );
    expect(source.items[0]).toMatchObject({
      id: '7',
      title: 'Запись & музыка',
      slug: 'old',
      publishedAt: '2020-03-04T15:00:00.000Z',
      categories: ['Личное'],
      tags: ['Песня'],
      html: '<h2>История</h2><p>Текст</p>',
    });
    expect(source.skipped).toHaveLength(1);
  });
  it('rejects malformed, foreign-host, entity and executable exports', () => {
    expect(() => readLegacyExport('{"items":[{"id":1}]}')).toThrow();
    expect(() => readLegacyExport('<!DOCTYPE rss><rss/>')).toThrow();
    expect(() => legacyItemSchema.parse({ ...item, url: 'https://evil.invalid/post' })).toThrow();
    expect(() => readSavedReference('window.CONTENT = (() => { throw 1; })()')).toThrow(
      'executable',
    );
  });
  it('maps WordPress featured attachment IDs and their original alt text', () => {
    const source = readLegacyExport(
      '<rss><channel><item><title>Запись</title><link>https://www.greywiese.blog/cover/</link><wp:post_id>1</wp:post_id><wp:post_type>post</wp:post_type><wp:post_name>cover</wp:post_name><content:encoded><![CDATA[<p>Запись</p>]]></content:encoded><wp:postmeta><wp:meta_key>_thumbnail_id</wp:meta_key><wp:meta_value>9</wp:meta_value></wp:postmeta></item><item><wp:post_type>attachment</wp:post_type><wp:post_id>9</wp:post_id><wp:attachment_url>https://www.greywiese.blog/media/cover.jpg</wp:attachment_url><wp:postmeta><wp:meta_key>_wp_attachment_image_alt</wp:meta_key><wp:meta_value>Перед репетицией</wp:meta_value></wp:postmeta></item></channel></rss>',
    );
    expect(source.items[0]).toMatchObject({
      image: 'https://www.greywiese.blog/media/cover.jpg',
      imageAlt: 'Перед репетицией',
    });
  });
  it('converts headings, lists, quotes, image relationships and safe embeds without executing HTML', async () => {
    const image = vi.fn().mockResolvedValue(17);
    const converted = await convertLegacyHtml(
      '<h2>Заголовок</h2><ul><li><b>Первый</b></li></ul><blockquote>Фраза</blockquote><img src="/media/a.png" alt="Сцена"><iframe src="https://www.youtube.com/embed/abc" title="Клип"></iframe><script>alert(1)</script><aside>Сохрани меня</aside><a href="javascript:alert(1)">Ссылка</a>',
      item.url,
      image,
    );
    const encoded = JSON.stringify(converted.body);
    expect(encoded).toContain('"type":"heading"');
    expect(encoded).toContain('"type":"list"');
    expect(encoded).toContain('"type":"quote"');
    expect(encoded).toContain('"value":17');
    expect(encoded).toContain('Сохрани меня');
    expect(encoded).not.toContain('javascript:');
    expect(encoded).not.toContain('alert(1)');
    expect(converted.unknownMarkup).toHaveLength(3);
    expect(image).toHaveBeenCalledWith('https://greywiese.blog/media/a.png', 'Сцена');
  });
  it('keeps unresolved image alt text and exact unknown markup for editorial review', async () => {
    const result = await convertLegacyHtml(
      '<custom-box data-test="x"><p>Не потерять</p></custom-box><img src="/photo.jpg" alt="У сцены">',
      item.url,
      async () => null,
    );
    expect(JSON.stringify(result.body)).toContain('Не потерять');
    expect(JSON.stringify(result.body)).toContain('У сцены');
    expect(result.unknownMarkup[0]).toContain('<custom-box data-test="x">');
    expect(result.warnings).toHaveLength(2);
  });
  it('maps trailing slash variants onto one locale URL independently of apex/www', () => {
    expect(legacyRedirects(item)).toEqual([
      { fromPath: '/first/', toPath: '/ru/journal/first' },
      { fromPath: '/first', toPath: '/ru/journal/first' },
    ]);
  });
  it('dry-run never requires a database, writes drafts or fetches media', async () => {
    const report = await importLegacyContent(
      { items: [item, item], skipped: [] },
      { dryRun: true },
    );
    expect(report.created).toEqual([item.url]);
    expect(report.skipped).toHaveLength(1);
    expect(report.failed).toEqual([]);
    await expect(
      importLegacyContent({ items: [item], skipped: [] }, { dryRun: false }),
    ).rejects.toThrow('administrator');
  });
  it('pins downloads to explicit public HTTPS hosts and refuses private destinations', () => {
    for (const address of [
      '127.0.0.1',
      '10.0.0.1',
      '172.16.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '::1',
      'fd00::1',
      '::ffff:127.0.0.1',
      '192.0.0.1',
      '192.0.2.1',
      '198.51.100.1',
      '203.0.113.1',
      '2001::1',
      '2001:0000:7f00:1::1',
      '2001:db8::1',
      '2001:20::1',
      '2002:7f00:1::1',
      '3fff::1',
    ])
      expect(isPublicAddress(address), address).toBe(false);
    expect(isPublicAddress('8.8.8.8')).toBe(true);
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
    expect(isPublicAddress('2001:4860:4860::8888')).toBe(true);
    for (const url of [
      'http://greywiese.blog/a',
      'https://127.0.0.1/a',
      'https://greywiese.blog:8443/a',
      'https://u:p@greywiese.blog/a',
      'https://evil.invalid/a',
    ])
      expect(() => validateRemoteUrl(url, ['greywiese.blog'])).toThrow();
  });
  it('honors explicit Codex robots exclusions and longest matching allow', () => {
    expect(
      robotsAllows('User-agent: *\nAllow: /\nUser-agent: Codex\nDisallow: /', '/sitemap.xml'),
    ).toBe(false);
    expect(robotsAllows('User-agent: Codex\nDisallow: /\nAllow: /allowed', '/allowed/post')).toBe(
      true,
    );
    expect(robotsAllows('User-agent: Codex\nDisallow: /*.xml$', '/sitemap.xml')).toBe(false);
    expect(robotsAllows('User-agent: Codex\nDisallow: /*.xml$', '/sitemap.xml/post')).toBe(true);
  });
});
