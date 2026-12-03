import { isEnabled } from '@/config/features';

import type { ContentCollection, ContentRoute } from './types';

const roots: Record<ContentCollection, string> = {
  albums: '/music',
  tracks: '/music',
  videos: '/watch',
  galleryAlbums: '/fans/gallery',
  galleryItems: '/fans/gallery',
  events: '/events',
  news: '/news',
  posts: '/journal',
  courses: '/courses',
};
export function contentPath(collection: ContentCollection, slug: string, album?: string): string {
  const encoded = encodeURIComponent(slug);
  return collection === 'tracks'
    ? `/music/${encodeURIComponent(album ?? '')}/${encoded}`
    : `${roots[collection]}/${encoded}`;
}
export function resolveContentRoute(parts: readonly string[]): ContentRoute | null {
  const [root, second, third, fourth] = parts;
  if (root === 'music' && isEnabled('music')) {
    if (parts.length === 1) return { collection: 'albums' };
    if (parts.length === 2 && second) return { collection: 'albums', slug: second };
    if (parts.length === 3 && second && third)
      return { collection: 'tracks', album: second, slug: third };
  }
  if (root === 'watch' && isEnabled('watch') && parts.length <= 2)
    return { collection: 'videos', ...(second ? { slug: second } : {}) };
  if (root === 'events' && isEnabled('events') && parts.length <= 2)
    return { collection: 'events', ...(second ? { slug: second } : {}) };
  if (root === 'news' && isEnabled('blog') && parts.length <= 2)
    return { collection: 'news', ...(second ? { slug: second } : {}) };
  if (root === 'journal' && isEnabled('blog')) {
    if (parts.length === 1) return { collection: 'posts' };
    if (parts.length === 2 && second) return { collection: 'posts', slug: second };
    if (parts.length === 3 && third && (second === 'category' || second === 'tag'))
      return { collection: 'posts', query: { [second]: third } };
  }
  if (root === 'courses' && isEnabled('courses') && parts.length <= 2)
    return { collection: 'courses', ...(second ? { slug: second } : {}) };
  if (
    root === 'learn' &&
    isEnabled('courses') &&
    parts.length === 3 &&
    second &&
    third &&
    /^\d+$/u.test(third)
  )
    return { collection: 'courses', slug: second, episode: Number(third) };
  if (
    root === 'fans' &&
    second === 'gallery' &&
    isEnabled('fans') &&
    isEnabled('fanUploads') &&
    !fourth
  ) {
    if (parts.length === 2) return { collection: 'galleryAlbums' };
    if (parts.length === 3 && third) return { collection: 'galleryAlbums', slug: third };
  }
  return null;
}
