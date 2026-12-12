import 'server-only';

import { notFound } from 'next/navigation';
import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';
import { localizedMetadata } from '@/modules/seo/metadata';

import { legalDocuments } from './legal-registry';

import type { LegalDocumentKey } from './legal-registry';
import type { Locale } from '@/i18n/config';

export const legalPaths = {
  'personal-data-consent': '/legal/privacy',
  'community-rules': '/rules',
  terms: '/legal/terms',
  cookies: '/legal/cookies',
  copyright: '/legal/copyright',
  'age-policy': '/legal/age',
} as const;

export const publishedLegalPaths = cache(async (locale: Locale) => {
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: 'pages',
    overrideAccess: false,
    locale,
    fallbackLocale: false,
    depth: 0,
    limit: legalDocuments.length,
    select: { key: true },
    where: {
      and: [
        { key: { in: legalDocuments.map((document) => document.key) } },
        { status: { equals: 'published' } },
      ],
    },
  });
  const published = new Set(result.docs.map((page) => page.key));
  return new Set<string>(
    legalDocuments.filter(({ key }) => published.has(key)).map(({ path }) => path),
  );
});

export const getLegalDocument = cache(async (key: LegalDocumentKey, locale: Locale) => {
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
});

export { legalDocuments };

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
