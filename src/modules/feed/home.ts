import 'server-only';

import { listThreads } from '@/modules/forum/queries';
import { lexicalText } from '@/modules/public-content/sanitize';
import { contentViewer, getContentList } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { Locale } from '@/i18n/config';
import type { ContentImage } from '@/modules/public-content/types';

function photoShape(cover?: ContentImage) {
  if (!cover) return undefined;
  if (!cover.width || !cover.height || cover.width > cover.height) return 'landscape';
  return cover.width === cover.height ? 'square' : 'portrait';
}

export async function blogOpening(locale: Locale) {
  const { features } = await getSitePolicy();
  if (!features.blog) return { features, posts: [] };
  // Even a full archive page of older pins must leave the latest photos within reach.
  const [pinned, recent, exclusive] = await Promise.all([
    getContentList('posts', locale, { homePosts: 'pinned' }),
    getContentList('posts', locale, { homePosts: 'recent' }),
    features.vip ? getContentList('posts', locale, { homePosts: 'vip' }) : null,
  ]);
  const open = recent.docs.filter((post) => !post.minLevel);
  const lead = pinned.docs.find((post) => post.pinned && !post.minLevel) ?? open[0];
  const vip = exclusive?.docs.find((post) => post.minLevel > 0);
  const posts = open.filter((post) => post.id !== lead?.id).slice(0, 3);
  if (!lead) return { features, posts, vip };
  const summary = lead.description.trim() || (await postPreviews(locale, [lead.id])).get(lead.id);
  return {
    features,
    lead: { ...lead, description: excerpt(summary), photoShape: photoShape(lead.cover) },
    vip,
    posts,
  };
}

export function excerpt(body?: string) {
  if (!body) return '';
  if (body.length <= 230) return body;
  return body.slice(0, 228).replace(/\s+\S*$/u, '') + '…';
}

export async function postPreviews(locale: Locale, ids: number[]) {
  if (!ids.length) return new Map<number, string>();
  const { payload, req } = await contentViewer();
  const { docs } = await payload.find({
    collection: 'posts',
    req,
    depth: 0,
    overrideAccess: false,
    locale,
    fallbackLocale: false,
    limit: ids.length,
    where: {
      id: { in: ids },
      _status: { equals: 'published' },
      minLevel: { equals: 0 },
      or: [
        { publishedAt: { exists: false } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
    select: { body: true },
  });
  return new Map(docs.map((doc) => [doc.id, lexicalText(doc.body)]));
}

export async function activeTopics(locale: Locale) {
  const { payload, req } = await contentViewer();
  const { items } = await listThreads(payload, req, { locale, filter: 'hot' });
  return items
    .filter((thread) => !thread.moderationStatus || thread.moderationStatus === 'visible')
    .slice(0, 3);
}
