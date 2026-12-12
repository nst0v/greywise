import 'server-only';

import { listThreads } from '@/modules/forum/queries';
import { lexicalText } from '@/modules/public-content/sanitize';
import { contentViewer, getContentList } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { Locale } from '@/i18n/config';

export async function blogOpening(locale: Locale) {
  const { features } = await getSitePolicy();
  if (!features.blog) return { features, posts: [] };
  const [{ docs }, exclusive] = await Promise.all([
    getContentList('posts', locale, { access: 'open' }),
    features.vip ? getContentList('posts', locale, { access: 'vip' }) : null,
  ]);
  const open = docs.filter((post) => !post.minLevel);
  const lead = open[0];
  const vip = exclusive?.docs.find((post) => post.minLevel > 0);
  const posts = open
    .slice(1)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .slice(0, 3);
  if (!lead) return { features, posts, vip };
  const { payload, req } = await contentViewer();
  const [linked, preview] = await Promise.all([
    features.forum
      ? payload.find({
          collection: 'threads',
          req,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          where: {
            linkedCollection: { equals: 'posts' },
            linkedId: { equals: lead.id },
            status: { equals: 'visible' },
            deletedAt: { exists: false },
          },
          select: { linkedId: true },
        })
      : null,
    lead.description ? null : postPreviews(locale, [lead.id]),
  ]);
  return {
    features,
    lead: { ...lead, description: lead.description || excerpt(preview?.get(lead.id)) },
    vip,
    posts,
    thread: linked?.docs[0]?.id,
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
