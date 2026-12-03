import 'server-only';

import { cache } from 'react';

import { getPayloadClient } from '@/lib/payload';

import type { Locale } from '@/i18n/config';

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
