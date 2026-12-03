import 'server-only';

import { notFound } from 'next/navigation';
import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';
import { localizedMetadata } from '@/modules/seo/metadata';

import type { Locale } from '@/i18n/config';

export const legalPaths = {
  'personal-data-consent': '/legal/privacy',
  'community-rules': '/rules',
} as const;

export const getLegalDocument = cache(
  async (key: 'personal-data-consent' | 'community-rules', locale: Locale) => {
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      locale,
      fallbackLocale: false,
      depth: 0,
      limit: 1,
      where: { and: [{ key: { equals: key } }, { status: { equals: 'published' } }] },
    });
    return result.docs[0] ?? null;
  },
);

export async function legalMetadata(key: keyof typeof legalPaths, locale: Locale) {
  const page = await getLegalDocument(key, locale);
  if (!page) notFound();
  return localizedMetadata({
    locale,
    pathname: legalPaths[key],
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
  });
}
