import { DomUtils, parseDocument } from 'htmlparser2';

import { transliterateSlug } from '@/modules/schema/slugs';

import { assertCrawlAllowed, fetchMigrationBytes, validateRemoteUrl } from './network';
import { legacyHosts, legacyItemSchema } from './source';

import type { LegacyItem, SourceExport } from './source';

export async function crawlLegacySitemap(sitemap: string): Promise<SourceExport> {
  const pending = [validateRemoteUrl(sitemap, legacyHosts).href];
  const seen = new Set<string>();
  const pages = new Set<string>();
  while (pending.length) {
    const url = pending.shift();
    if (!url || seen.has(url)) continue;
    if (seen.size >= 50) throw new Error('Sitemap limit is 50 documents.');
    seen.add(url);
    await assertCrawlAllowed(url);
    const xml = (await fetchMigrationBytes(url, legacyHosts)).toString('utf8');
    if (/<!DOCTYPE|<!ENTITY/iu.test(xml)) throw new Error('Sitemap DTDs/entities are refused.');
    const document = parseDocument(xml, { xmlMode: true });
    const locs = DomUtils.findAll((node) => node.name === 'loc', document.children);
    const isIndex =
      DomUtils.findAll((node) => node.name === 'sitemapindex', document.children).length > 0;
    for (const loc of locs) {
      const target = validateRemoteUrl(DomUtils.textContent(loc).trim(), legacyHosts).href;
      if (isIndex) pending.push(target);
      else pages.add(target);
      if (pages.size > 500) throw new Error('Page limit is 500 URLs; split the export.');
    }
  }
  const items: LegacyItem[] = [];
  const skipped: string[] = [];
  for (const url of pages) {
    await assertCrawlAllowed(url);
    const document = parseDocument((await fetchMigrationBytes(url, legacyHosts)).toString('utf8'));
    const article = DomUtils.findOne((node) => node.name === 'article', document.children);
    const main = article ?? DomUtils.findOne((node) => node.name === 'main', document.children);
    if (!main) {
      skipped.push(`${url}: no article/main content; export this page manually`);
      continue;
    }
    const title =
      DomUtils.findOne((node) => node.name === 'h1', main.children) ??
      DomUtils.findOne((node) => node.name === 'title', document.children);
    const type =
      /getcourse|data-pay-widget/iu.test(DomUtils.getOuterHTML(main)) ||
      /\/courses?\//u.test(new URL(url).pathname)
        ? 'course'
        : 'post';
    const name = title ? DomUtils.textContent(title).trim() : '';
    const slug = decodeURIComponent(
      new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? transliterateSlug(name),
    );
    const dateNode = DomUtils.findOne(
      (node) =>
        node.name === 'meta' &&
        ['article:published_time', 'datePublished'].includes(
          node.attribs.property ?? node.attribs.name ?? '',
        ),
      document.children,
    );
    const publishedAt = dateNode?.attribs.content;
    items.push(
      legacyItemSchema.parse({
        id: url,
        type,
        url,
        title: name,
        slug,
        html: DomUtils.getInnerHTML(main),
        ...(publishedAt ? { publishedAt } : {}),
      }),
    );
  }
  return { items, skipped };
}
