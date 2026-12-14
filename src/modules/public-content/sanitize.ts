import { currencies } from '@/i18n/config';
import { supportedImageTypes } from '@/modules/uploads/validation';

import type { ContentImage, ContentInterest, ContentTariff } from './types';

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}
export function number(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
export function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(record) : [];
}
export function contentInterests(value: unknown): ContentInterest[] {
  return rows(value).flatMap((row) => {
    const id = text(row.id);
    const label = text(row.text);
    return id && label ? [{ id, text: label }] : [];
  });
}
export function relationId(value: unknown): number | undefined {
  return number(record(value).id) ?? number(value);
}
export function publicHref(value: unknown): string | undefined {
  const href = text(value);
  if (/^\/(?!\/)[^\\\u0000-\u0020]*$/u.test(href)) return href;
  try {
    const url = new URL(href);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}
export function publicImage(value: unknown): ContentImage | undefined {
  const image = record(value);
  const id = number(image.id);
  if (
    !id ||
    /privateMedia|private-media/iu.test(text(image.url)) ||
    text(image.collection) === 'privateMedia'
  )
    return undefined;
  const x = number(image.focalX);
  const y = number(image.focalY);
  // Public uploads always use the access-controlled application route, never S3 metadata.
  return {
    src: `/api/media/file/${encodeURIComponent(text(image.filename))}`,
    alt: text(image.alt),
    ...(text(image.blurhash) ? { blurhash: text(image.blurhash) } : {}),
    ...(x !== undefined && y !== undefined ? { focalPoint: { x, y } } : {}),
  };
}
export function publicPostCover(value: unknown, title: string): ContentImage | undefined {
  const image = record(value);
  // The media library also holds video files and older member uploads.
  if (
    (image.collection != null && image.collection !== 'media') ||
    image.uploadedBy != null ||
    !/^[^/\\]+\.(?:jpe?g|png|webp)$/iu.test(text(image.filename)) ||
    (image.mimeType != null && !supportedImageTypes.some((type) => type === image.mimeType))
  )
    return undefined;
  const cover = publicImage(image);
  if (!cover) return undefined;
  if (!cover.alt.trim()) cover.alt = title;
  // The uncropped hero rendition has already applied the camera's EXIF rotation.
  const pixels = (n: unknown): n is number =>
    typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
  for (const { width, height } of [record(record(image.sizes).hero), image]) {
    if (pixels(width) && pixels(height)) return { ...cover, width, height };
  }
  return cover;
}
export function lexicalText(value: unknown): string {
  const node = record(value);
  const own = text(node.text);
  return [
    own,
    ...rows(node.children).map(lexicalText),
    ...(node.root ? [lexicalText(node.root)] : []),
  ]
    .filter(Boolean)
    .join(' ');
}
function faqText(node: Record<string, unknown>): string {
  if (node.type === 'text') return text(node.text);
  if (node.type === 'linebreak') return '\n';
  return rows(node.children)
    .map(faqText)
    .join(node.type === 'list' ? '\n' : '');
}
export function contentFaqs(value: unknown): { question: string; answer: string }[] {
  return rows(value).flatMap((faq) => {
    const question = text(faq.question).trim();
    // Each top-level Lexical block is one reply. Inline formatting keeps its original spacing.
    const answer = rows(record(record(faq.answer).root).children)
      .map((block) => faqText(block).trim())
      .filter(Boolean)
      .join('\n\n');
    return question && answer ? [{ question, answer }] : [];
  });
}
export function contentTariffs(value: unknown): ContentTariff[] {
  return rows(value).map((row) => ({
    id: text(row.id) || undefined,
    name: text(row.name),
    photo: publicImage(row.photo),
    style: row.style === 'peach' || row.style === 'olive' ? row.style : 'paper',
    features: rows(row.features).map((feature) => ({
      text: text(feature.text),
      tooltip: text(feature.tooltip) || undefined,
      included: feature.included !== false,
    })),
    prices: rows(row.prices).flatMap((price) => {
      const currency = currencies.find((candidate) => candidate === price.currency);
      const amount = number(price.amount);
      return currency && amount !== undefined
        ? [{ currency, amount, vipAmount: number(price.vipAmount) }]
        : [];
    }),
    accessAfterSeasonMonths: number(row.accessAfterSeasonMonths),
    installment: rows(record(row.installment).prices).length
      ? {
          months: number(record(row.installment).months),
          prices: rows(record(row.installment).prices).flatMap((price) => {
            const currency = currencies.find((candidate) => candidate === price.currency);
            const amount = number(price.amount);
            return currency && amount !== undefined ? [{ currency, amount }] : [];
          }),
        }
      : undefined,
    seatsLeft: number(row.seatsLeft),
    status: text(row.status),
  }));
}

export function editorialBlocks(value: unknown): Record<string, unknown>[] {
  return rows(value).map((block) => {
    const kind = text(block.blockType);
    const result: Record<string, unknown> = { blockType: kind };
    if (text(block.id)) result.id = text(block.id);
    for (const key of [
      'title',
      'text',
      'caption',
      'buttonLabel',
      'buttonPath',
      'attribution',
      'url',
    ])
      if (typeof block[key] === 'string')
        result[key] = ['buttonPath', 'url'].includes(key) ? publicHref(block[key]) : block[key];
    if (kind === 'richText') result.body = editorialDocument(block.body);
    if (['image', 'hero'].includes(kind)) result.image = publicImage(block.image);
    if (['gallery', 'filmStrip'].includes(kind))
      result.images = rows(block.images).flatMap((image) => {
        const safe = publicImage(image);
        return safe ? [safe] : [];
      });
    if (
      [
        'callout',
        'pullQuote',
        'manifesto',
        'divider',
        'viewfinderCTA',
        'image',
        'gallery',
        'hero',
        'filmStrip',
        'richText',
      ].includes(kind)
    )
      return result;
    if (['videoEmbed', 'courseCTA', 'episodeCarousel', 'plans'].includes(kind)) {
      const relation = record(block.video ?? block.course);
      result.reference = {
        id: relationId(relation),
        title: text(relation.title),
        slug: text(relation.slug),
        minLevel: number(relation.minLevel) ?? 0,
      };
      if (kind === 'plans')
        result.plans = rows(block.plans).map((plan) => ({
          id: relationId(plan),
          name: text(plan.name),
          description: text(plan.tagline),
          perks: rows(plan.perks).map((perk) => ({ text: text(perk.text) })),
          level: number(plan.level),
          prices: rows(plan.prices).map((price) => ({
            currency: text(price.currency),
            amount: number(price.amount),
          })),
        }));
    }
    if (kind === 'audienceChecklist') result.items = contentInterests(block.items);
    if (kind === 'columnList')
      result.items = rows(block.items).map((row) => ({ text: text(row.text) }));
    if (kind === 'statsRow')
      result.items = rows(block.items).map((row) => ({
        value: text(row.value),
        label: text(row.label),
      }));
    if (kind === 'reelsField')
      result.reels = rows(block.reels).map((reel) => ({
        id: relationId(reel),
        title: text(reel.title),
        platform: text(reel.platform),
        url: (number(reel.minLevel) ?? 0) === 0 ? publicHref(reel.url) : undefined,
        poster: publicImage(reel.poster),
        minLevel: number(reel.minLevel) ?? 0,
      }));
    if (kind === 'chatFAQ') result.items = contentFaqs(block.items);
    return result;
  });
}
export function editorialDocument(value: unknown): unknown {
  function node(input: unknown): Record<string, unknown> {
    const source = record(input);
    const output: Record<string, unknown> = {};
    for (const key of [
      'type',
      'version',
      'text',
      'format',
      'tag',
      'listType',
      'start',
      'value',
      'mode',
      'detail',
      'indent',
      'direction',
    ])
      if (['string', 'number'].includes(typeof source[key])) output[key] = source[key];
    if (Array.isArray(source.children)) output.children = source.children.map(node);
    if (source.root) output.root = node(source.root);
    if (source.type === 'block') output.fields = editorialBlocks([source.fields])[0];
    if (source.type === 'upload' && source.relationTo === 'media')
      output.image = publicImage(source.value);
    if (source.type === 'link' || source.type === 'autolink') {
      const fields = record(source.fields);
      output.fields = { url: publicHref(fields.url), newTab: fields.newTab === true };
    }
    return output;
  }
  return value ? node(value) : undefined;
}
