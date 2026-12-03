import 'server-only';

import { cache } from 'react';

import { isEnabled } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';

export function parseLegacyTarget(
  path: string,
): { locale: 'ru' | 'uk'; collection: 'posts' | 'courses'; slug: string } | null {
  const match = /^\/(ru|uk)\/(journal|courses)\/([^/?#]+)$/u.exec(path);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  try {
    return {
      locale: match[1] === 'uk' ? 'uk' : 'ru',
      collection: match[2] === 'courses' ? 'courses' : 'posts',
      slug: decodeURIComponent(match[3]),
    };
  } catch {
    return null;
  }
}

// Draft targets stay private; forwarding activates only after the artist publishes them.
export const resolveLegacyRedirect = cache(async (pathname: string): Promise<string | null> => {
  if (!/^\/(?!\/)[^\\\u0000-\u0020]*$/u.test(pathname)) return null;
  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: 'redirects',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    select: { toPath: true, status: true },
    where: { fromPath: { equals: pathname } },
  });
  const rule = result.docs[0];
  if (!rule || rule.status !== 301 || rule.toPath === pathname) return null;
  const target = parseLegacyTarget(rule.toPath);
  if (!target || !isEnabled(target.collection === 'posts' ? 'blog' : 'courses')) return null;
  const live = await payload.find({
    collection: target.collection,
    locale: target.locale,
    fallbackLocale: false,
    // A published gated page has a public teaser; only its slug leaves this lookup.
    overrideAccess: true,
    depth: 0,
    limit: 1,
    select: { slug: true },
    where: {
      and: [
        { slug: { equals: target.slug } },
        { _status: { equals: 'published' } },
        {
          or: [
            { publishedAt: { less_than_equal: new Date().toISOString() } },
            { publishedAt: { exists: false } },
          ],
        },
      ],
    },
  });
  return live.docs.length ? rule.toPath : null;
});
