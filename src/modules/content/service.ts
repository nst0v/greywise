import 'server-only';

import { cache } from 'react';
import { z } from 'zod';

import { locales } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';

import type { Locale } from '@/i18n/config';
import type { Page } from '@/payload-types';

const localizedText = z.partialRecord(z.enum(locales), z.string().nullish());
const snapshotSchema = z.object({
  id: z.number(),
  title: localizedText,
  slug: localizedText,
  body: z.partialRecord(
    z.enum(locales),
    z
      .custom<Page['body']>((value) =>
        Boolean(value && typeof value === 'object' && 'root' in value),
      )
      .nullish(),
  ),
  seoTitle: localizedText.nullish(),
  seoDescription: localizedText.nullish(),
  status: z.enum(['draft', 'published']),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PublicPage = { page: Page; sourceLocale: Locale; alternates: Record<Locale, string> };

export function resolvePageSnapshot(input: unknown, locale: Locale): PublicPage | null {
  const parsed = snapshotSchema.safeParse(input);
  if (!parsed.success || parsed.data.status !== 'published') return null;
  const data = parsed.data;
  const order = [locale, ...locales.filter((candidate) => candidate !== locale)];
  const sourceLocale = order.find(
    (candidate) => data.title[candidate] && data.slug[candidate] && data.body[candidate],
  );
  if (!sourceLocale) return null;
  const title = data.title[sourceLocale];
  const slug = data.slug[sourceLocale];
  const body = data.body[sourceLocale];
  if (!title || !slug || !body) return null;
  const alternates = Object.fromEntries(
    locales.map((candidate) => [
      candidate,
      `/pages/${encodeURIComponent(data.slug[candidate] || slug)}`,
    ]),
  ) as Record<Locale, string>;
  return {
    page: {
      id: data.id,
      title,
      slug,
      body,
      status: data.status,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      seoTitle: data.seoTitle?.[sourceLocale],
      seoDescription: data.seoDescription?.[sourceLocale],
    },
    sourceLocale,
    alternates,
  };
}

export const getPublicPage = cache(
  async (slug: string, locale: Locale): Promise<PublicPage | null> => {
    const payload = await getPayloadClient();
    const results = await Promise.all(
      locales.map((language) =>
        payload.find({
          collection: 'pages',
          locale: language,
          fallbackLocale: false,
          overrideAccess: false,
          where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
          limit: 1,
          depth: 0,
          select: { slug: true },
        }),
      ),
    );
    const requested = results[locales.indexOf(locale)]?.docs[0];
    const match = requested ?? results.flatMap((result) => result.docs)[0];
    if (!match) return null;
    const document = await payload.findByID({
      collection: 'pages',
      id: match.id,
      locale: 'all',
      fallbackLocale: false,
      overrideAccess: false,
      depth: 0,
    });
    return resolvePageSnapshot(document, locale);
  },
);

export async function listPublicPages(locale: Locale): Promise<PublicPage[]> {
  const payload = await getPayloadClient();
  const pages: PublicPage[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const result = await payload.find({
      collection: 'pages',
      locale: 'all',
      fallbackLocale: false,
      overrideAccess: false,
      where: { status: { equals: 'published' } },
      limit: 100,
      page,
      depth: 0,
      sort: 'id',
    });
    for (const document of result.docs) {
      const resolved = resolvePageSnapshot(document, locale);
      if (resolved) pages.push(resolved);
    }
    hasNext = result.hasNextPage;
    page += 1;
  }
  return pages;
}
