import 'server-only';

import { cache } from 'react';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { isPublishedMediaOwner } from '@/modules/media/policy';

import { channelFeed } from './youtube';

import type { Locale } from '@/i18n/config';

export const videoKindSchema = z.enum(['episodes', 'shorts']);

export const watchCatalog = cache(async (locale: Locale, preview = false) => {
  if (!isEnabled('watch')) return [];
  const feed = await channelFeed();
  if (!feed?.length) return feed === null ? null : [];
  const payload = await getPayloadClient();
  // Reserve even unavailable CMS entries so a feed URL cannot bypass an editorial gate.
  const matches = await payload.find({
    collection: 'videos',
    locale,
    fallbackLocale: false,
    overrideAccess: true,
    trash: true,
    draft: preview,
    depth: 1,
    page: 1,
    limit: 100,
    where: {
      and: [
        { provider: { equals: 'youtube' } },
        { externalId: { in: feed.map((entry) => entry.externalId) } },
      ],
    },
    select: {
      externalId: true,
      slug: true,
      title: true,
      description: true,
      poster: true,
      publishedAt: true,
      updatedAt: true,
      minLevel: true,
      _status: true,
      deletedAt: true,
    },
  });
  if (matches.hasNextPage) return null;
  return feed.flatMap((entry) => {
    const records = matches.docs.filter((doc) => doc.externalId === entry.externalId);
    const doc = records[0];
    if (
      records.length > 1 ||
      (doc &&
        ((!preview && !isPublishedMediaOwner(doc)) || doc.deletedAt || !doc.slug || !doc.title))
    )
      return [];
    return [
      {
        id: doc?.id,
        slug: doc?.slug ?? `yt_${entry.externalId}`,
        title: doc?.title ?? entry.title,
        description: doc?.description,
        poster: doc?.poster,
        provider: 'youtube' as const,
        externalId: entry.externalId,
        isShort: entry.isShort,
        publishedAt: entry.publishedAt,
        updatedAt: doc?.updatedAt ?? entry.publishedAt,
        minLevel: doc?.minLevel ?? 0,
      },
    ];
  });
});
