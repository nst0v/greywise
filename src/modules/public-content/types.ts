import type { Currency, Locale } from '@/i18n/config';
import type { PostFormat, PostSeries } from '@/modules/feed/series';

export const contentCollections = [
  'albums',
  'tracks',
  'videos',
  'galleryAlbums',
  'galleryItems',
  'events',
  'news',
  'posts',
  'courses',
] as const;
export type ContentCollection = (typeof contentCollections)[number];
export type GateState = 'open' | 'teaser' | 'upsell' | 'granted';
export type ContentImage = {
  src: string;
  fallbackSrc?: string;
  alt: string;
  width?: number;
  height?: number;
  blurhash?: string;
  focalPoint?: { x: number; y: number };
};
export type ContentLink = { label: string; href: string };
export type ContentInterest = { id: string; text: string };
export type ContentEpisode = {
  number: number;
  title: string;
  summary: string;
  releaseDate?: string;
  cover?: ContentImage;
  body?: unknown;
  transcript?: unknown;
  isFreePreview: boolean;
};
export type ContentTariff = {
  id?: string;
  name: string;
  photo?: ContentImage;
  style: 'paper' | 'peach' | 'olive';
  features: { text: string; tooltip?: string; included: boolean }[];
  prices: { currency: Currency; amount: number; vipAmount?: number }[];
  installment?: { months?: number; prices: { currency: Currency; amount: number }[] };
  accessAfterSeasonMonths?: number;
  seatsLeft?: number;
  status: string;
};
export type PublicContent = {
  id: number;
  collection: ContentCollection;
  title: string;
  slug: string;
  pathname: string;
  locale: Locale;
  alternates: Partial<Record<Locale, string>>;
  description: string;
  subtitle?: string;
  cover?: ContentImage;
  publishedAt?: string;
  minLevel: number;
  blurhash?: string;
  gate: GateState;
  body?: unknown;
  transcript?: unknown;
  lyrics?: unknown;
  readingTime?: number;
  category?: { id: number; title: string; slug: string };
  tags: string[];
  pinned: boolean;
  series?: PostSeries;
  format?: PostFormat;
  releaseDate?: string;
  links: ContentLink[];
  duration?: number;
  playCount?: number;
  album?: { id: number; title: string; slug: string };
  provider?: 'youtube' | 'vk' | 'file';
  externalId?: string;
  isShort?: boolean;
  chapters: { startsAt: number; title: string }[];
  city?: string;
  venue?: string;
  startsAt?: string;
  timezone?: string;
  ticketUrl?: string;
  mapUrl?: string;
  goingCount?: number;
  status?: string;
  episodes: ContentEpisode[];
  stats: { value: string; label: string }[];
  audience: ContentInterest[];
  outcomes: string[];
  isBlogCourse?: boolean;
  tariffs: ContentTariff[];
  layout: unknown[];
  externalCheckoutUrl?: string;
  nativeCheckoutEnabled?: boolean;
  minLevelDiscount: number;
  durationLabel?: string;
  faqs: { question: string; answer: string }[];
  reels: { title: string; platform: string; url?: string; poster?: ContentImage }[];
};
export type ContentList = {
  docs: PublicContent[];
  unavailable?: boolean;
  page: number;
  totalPages: number;
  totalDocs: number;
  hasNextPage: boolean;
};
export type ContentQuery = {
  page?: number;
  videoKind?: 'episodes' | 'shorts';
  q?: string;
  category?: string;
  tag?: string;
  series?: PostSeries;
  format?: PostFormat;
  city?: string;
  past?: boolean;
  album?: number;
  homePosts?: 'pinned' | 'recent' | 'vip';
};
export type ContentRoute = {
  collection: ContentCollection;
  slug?: string;
  album?: string;
  episode?: number;
  query?: ContentQuery;
};
