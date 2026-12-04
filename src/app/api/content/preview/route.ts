import { z } from 'zod';

import { env } from '@/lib/env';
import { requireRole } from '@/modules/auth/guards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const query = z.object({
  collection: z.enum([
    'pages',
    'posts',
    'courses',
    'albums',
    'tracks',
    'videos',
    'events',
    'news',
    'galleryAlbums',
    'galleryItems',
  ]),
  id: z.coerce.number().int().positive(),
  locale: z.enum(['ru', 'uk']),
});
const paths = {
  posts: 'journal',
  courses: 'courses',
  albums: 'music',
  videos: 'watch',
  events: 'events',
  news: 'news',
  pages: 'pages',
  galleryAlbums: 'fans/gallery',
  galleryItems: 'fans/gallery',
  tracks: 'music',
};
export async function GET(request: Request) {
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    const { payload, user } = await requireRole(request.headers, ['admin', 'artist', 'moderator']);
    const { collection, id, locale } = parsed.data;
    const doc = await payload.findByID({
      collection,
      id,
      locale,
      fallbackLocale: false,
      draft: true,
      overrideAccess: false,
      user,
      depth: 0,
    });
    const slug: unknown = 'slug' in doc ? doc.slug : '';
    let path = paths[collection];
    if (collection === 'pages' && 'key' in doc && doc.key === 'home') path = '';
    else if (collection === 'pages' && 'key' in doc && doc.key === 'about') path = 'about';
    else if (collection === 'tracks' && 'album' in doc) {
      const albumId = typeof doc.album === 'number' ? doc.album : doc.album.id;
      const album = await payload.findByID({
        collection: 'albums',
        id: albumId,
        locale,
        draft: true,
        overrideAccess: false,
        user,
        depth: 0,
      });
      path += `/${encodeURIComponent(album.slug)}/${encodeURIComponent(String(slug))}`;
    } else if (typeof slug === 'string' && !collection.startsWith('gallery'))
      path += `/${encodeURIComponent(slug)}`;
    const destination = new URL(`/${locale}/${path}`, env.NEXT_PUBLIC_SITE_URL);
    destination.searchParams.set('preview', '1');
    return new Response(null, {
      status: 302,
      headers: { location: destination.toString(), 'cache-control': 'private, no-store' },
    });
  } catch {
    return new Response(null, { status: 403 });
  }
}
