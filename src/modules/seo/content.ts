import 'server-only';

import { localizedMetadata, localizedUrl } from './metadata';

import type { PublicContent } from '@/modules/public-content/types';

export async function contentMetadata(doc: PublicContent) {
  const metadata = await localizedMetadata({
    locale: doc.locale,
    pathname: doc.pathname,
    title: doc.title,
    description: doc.description,
    alternates: doc.alternates,
  });
  const image = localizedUrl(doc.locale, `/og/${doc.collection}/${encodeURIComponent(doc.slug)}`);
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      images: [{ url: image, width: 1200, height: 630, alt: doc.title }],
    },
    twitter: {
      card: 'summary_large_image' as const,
      title: doc.title,
      description: doc.description,
      images: [image],
    },
  };
}
const types = {
  albums: 'MusicAlbum',
  tracks: 'MusicRecording',
  videos: 'VideoObject',
  galleryAlbums: 'ImageGallery',
  galleryItems: 'ImageObject',
  events: 'Event',
  news: 'Article',
  posts: 'Article',
  courses: 'Course',
} as const;
export function contentJsonLd(doc: PublicContent): string {
  const url = localizedUrl(doc.locale, doc.pathname);
  const item: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': types[doc.collection],
    name: doc.title,
    description: doc.description,
    url,
    inLanguage: doc.locale,
  };
  if (doc.cover) item.image = new URL(doc.cover.src, url).toString();
  if (doc.publishedAt) item.datePublished = doc.publishedAt;
  if (doc.minLevel > 0) item.isAccessibleForFree = false;
  if (doc.collection === 'posts' || doc.collection === 'news') {
    item.headline = doc.title;
    item.author = { '@type': 'Person', name: 'greywiese' };
  }
  if (doc.collection === 'tracks') {
    item.byArtist = { '@type': 'Person', name: 'greywiese' };
    if (doc.duration) item.duration = `PT${Math.round(doc.duration)}S`;
    if (doc.album) item.inAlbum = { '@type': 'MusicAlbum', name: doc.album.title };
  }
  if (doc.collection === 'albums') {
    item.byArtist = { '@type': 'Person', name: 'greywiese' };
    if (doc.releaseDate) item.datePublished = doc.releaseDate;
  }
  if (doc.collection === 'videos' && doc.duration) item.duration = `PT${Math.round(doc.duration)}S`;
  if (doc.collection === 'events') {
    item.startDate = doc.startsAt;
    item.eventAttendanceMode = 'https://schema.org/OfflineEventAttendanceMode';
    item.eventStatus =
      doc.status === 'canceled'
        ? 'https://schema.org/EventCancelled'
        : doc.status === 'postponed'
          ? 'https://schema.org/EventPostponed'
          : 'https://schema.org/EventScheduled';
    item.location = {
      '@type': 'Place',
      name: doc.venue,
      address: { '@type': 'PostalAddress', addressLocality: doc.city },
    };
    item.performer = { '@type': 'Person', name: 'greywiese' };
    if (doc.ticketUrl)
      item.offers = {
        '@type': 'Offer',
        url: doc.ticketUrl,
        availability:
          doc.status === 'canceled'
            ? 'https://schema.org/Discontinued'
            : 'https://schema.org/InStock',
      };
  }
  if (doc.collection === 'courses') {
    item.provider = { '@type': 'Person', name: 'greywiese' };
    item.offers = doc.tariffs.flatMap((tariff) =>
      tariff.prices.map((price) => ({
        '@type': 'Offer',
        name: tariff.name,
        priceCurrency: price.currency,
        price: price.amount / 100,
        availability:
          doc.status === 'soldOut' || tariff.status === 'soldOut' || tariff.seatsLeft === 0
            ? 'https://schema.org/SoldOut'
            : doc.status === 'comingSoon'
              ? 'https://schema.org/PreOrder'
              : 'https://schema.org/InStock',
        ...(doc.externalCheckoutUrl ? { url: doc.externalCheckoutUrl } : {}),
      })),
    );
  }
  return JSON.stringify(item).replace(/</gu, '\\u003c');
}
