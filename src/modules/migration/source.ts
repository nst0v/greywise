import { DomUtils, parseDocument } from 'htmlparser2';
import { z } from 'zod';

import { slugSchema } from '@/modules/content/validation';

export const legacyHosts = ['greywiese.blog', 'www.greywiese.blog'] as const;
const legacyUrl = z.url().refine((value) => {
  const url = new URL(value);
  return (
    legacyHosts.some((host) => host === url.hostname) &&
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port
  );
});
const courseData = z.object({
  durationLabel: z.string().optional(),
  stats: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  audienceChecklist: z.array(z.object({ text: z.string() })).optional(),
  outcomes: z.array(z.object({ text: z.string() })).optional(),
  episodes: z
    .array(
      z.object({
        number: z.number().int().positive(),
        title: z.string(),
        summary: z.string().optional(),
        lessons: z.array(z.object({ title: z.string() })).optional(),
      }),
    )
    .optional(),
  tariffs: z
    .array(
      z.object({
        name: z.string(),
        style: z.enum(['paper', 'peach', 'olive']),
        status: z.enum(['available', 'soldOut']),
        features: z.array(
          z.object({ text: z.string(), tooltip: z.string().optional(), included: z.boolean() }),
        ),
        prices: z.array(
          z.object({
            currency: z.enum(['RUB', 'UAH', 'EUR']),
            amount: z.number().int().nonnegative(),
          }),
        ),
        accessAfterSeasonMonths: z.number().int().nonnegative().optional(),
      }),
    )
    .optional(),
  schedule: z.object({ label: z.string() }).optional(),
});
export const legacyItemSchema = z.object({
  id: z.union([z.string().min(1), z.number().int()]).transform(String),
  type: z.enum(['post', 'course']),
  url: legacyUrl,
  slug: slugSchema,
  title: z.string().trim().min(1).max(200),
  html: z.string(),
  excerpt: z.string().max(600).optional(),
  publishedAt: z.iso.datetime({ offset: true }).optional(),
  categories: z.array(z.string().trim().min(1)).default([]),
  tags: z.array(z.string().trim().min(1)).default([]),
  image: z.url().optional(),
  imageAlt: z.string().optional(),
  checkoutUrl: z.url().optional(),
  courseData: courseData.optional(),
  notes: z.array(z.string()).default([]),
  faqs: z.array(z.object({ question: z.string().min(1), html: z.string() })).default([]),
});
export type LegacyItem = z.infer<typeof legacyItemSchema>;
export type SourceExport = { items: LegacyItem[]; skipped: string[] };
type DomNode = ReturnType<typeof parseDocument>['children'][number];

function childText(node: DomNode, name: string): string {
  if (!('children' in node)) return '';
  const element = node.children.find((child) => 'name' in child && child.name === name);
  return element ? DomUtils.textContent(element).trim() : '';
}
function wordpressMeta(node: DomNode, key: string): string {
  if (!('children' in node)) return '';
  const entry = node.children.find(
    (child) =>
      'name' in child && child.name === 'wp:postmeta' && childText(child, 'wp:meta_key') === key,
  );
  return entry ? childText(entry, 'wp:meta_value') : '';
}
function wordpressDate(value: string): string | undefined {
  if (!value || value.startsWith('0000-')) return undefined;
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
export function readLegacyExport(source: string): SourceExport {
  if (!source.trimStart().startsWith('<')) {
    const parsed: unknown = JSON.parse(source);
    const container = z
      .union([
        z.array(legacyItemSchema),
        z.object({ items: z.array(legacyItemSchema) }).transform((value) => value.items),
      ])
      .parse(parsed);
    return { items: container, skipped: [] };
  }
  if (/<!DOCTYPE|<!ENTITY/iu.test(source)) throw new Error('XML entities and DTDs are refused.');
  const document = parseDocument(source, { xmlMode: true, decodeEntities: true });
  const entries = DomUtils.findAll((node) => node.name === 'item', document.children);
  const attachments = new Map(
    entries
      .filter((entry) => childText(entry, 'wp:post_type') === 'attachment')
      .map((entry) => [
        childText(entry, 'wp:post_id'),
        {
          url: childText(entry, 'wp:attachment_url'),
          alt: wordpressMeta(entry, '_wp_attachment_image_alt'),
        },
      ]),
  );
  const items: LegacyItem[] = [];
  const skipped: string[] = [];
  for (const entry of entries) {
    const type = childText(entry, 'wp:post_type');
    const url = childText(entry, 'link');
    if (!['post', 'course', 'courses', 'lp_course'].includes(type)) {
      skipped.push(`${url || childText(entry, 'wp:post_id')}: unsupported WordPress type ${type}`);
      continue;
    }
    const taxonomy = entry.children.filter((child) => 'name' in child && child.name === 'category');
    const terms = (domain: string) =>
      taxonomy.flatMap((node) =>
        'attribs' in node && node.attribs.domain === domain ? [DomUtils.textContent(node)] : [],
      );
    const cover = attachments.get(wordpressMeta(entry, '_thumbnail_id'));
    items.push(
      legacyItemSchema.parse({
        id: childText(entry, 'wp:post_id') || url,
        type: type === 'post' ? 'post' : 'course',
        url,
        slug: decodeURIComponent(childText(entry, 'wp:post_name')),
        title: childText(entry, 'title'),
        html: childText(entry, 'content:encoded'),
        excerpt: childText(entry, 'excerpt:encoded').slice(0, 600) || undefined,
        publishedAt: wordpressDate(
          childText(entry, 'wp:post_date_gmt') || childText(entry, 'pubDate'),
        ),
        categories: terms('category'),
        tags: terms('post_tag'),
        ...(cover?.url ? { image: cover.url, imageAlt: cover.alt } : {}),
      }),
    );
  }
  if (!entries.length) throw new Error('Expected a WordPress WXR export with item elements.');
  return { items, skipped };
}

export function legacyRedirects(item: LegacyItem): { fromPath: string; toPath: string }[] {
  const source = new URL(item.url);
  const path = `${source.pathname}${source.search}`;
  const toPath = `/ru/${item.type === 'course' ? 'courses' : 'journal'}/${encodeURIComponent(item.slug)}`;
  const paths = new Set([path]);
  if (source.pathname !== '/') {
    const alternate = source.pathname.endsWith('/')
      ? source.pathname.slice(0, -1)
      : `${source.pathname}/`;
    paths.add(`${alternate}${source.search}`);
  }
  return [...paths].map((fromPath) => ({ fromPath, toPath }));
}
