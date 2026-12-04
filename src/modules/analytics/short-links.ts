import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { portal } from '@/config/portal';
import { isRouteEnabled, routeIds, routePath } from '@/config/routes';
import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { negotiateLocale } from '@/modules/i18n/negotiate';
import { analyticsAllowed } from '@/modules/legal/analytics-consent';

import {
  analyticsConsentCookie,
  publicPathSchema,
  readCookie,
  shortLinkSlugSchema,
  visitSchema,
} from './schema';
import { recordPageView } from './storage';

export function shortLinkDestination(
  target: string,
  localizedTarget: string | null | undefined,
  locale: 'ru' | 'uk',
) {
  const chosen = localizedTarget || target;
  if (!publicPathSchema.safeParse(chosen).success) return null;
  const path = chosen.replace(/^\/(?:ru|uk)(?=\/|$)/u, '') || '/';
  return `/${locale}${path === '/' ? '' : path}`;
}
export async function resolveShortLink(request: Request, slug: string) {
  const headers = { 'cache-control': 'private, no-store', vary: 'Cookie, Accept-Language' };
  if (!shortLinkSlugSchema.safeParse(slug).success)
    return new Response(null, { status: 404, headers });
  const locale = negotiateLocale({
    cookieLocale: readCookie(request.headers, 'NEXT_LOCALE'),
    acceptLanguage: request.headers.get('accept-language'),
  });
  const payload = await getPayloadClient();
  // Public routing reads only the two configured destinations, never editorial/private documents.
  const found = await payload.find({
    collection: 'shortLinks',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    locale,
    fallbackLocale: false,
    where: { slug: { equals: slug } },
    select: { targetPath: true, localizedTarget: true },
  });
  const link = found.docs[0];
  const destination = link
    ? shortLinkDestination(link.targetPath, link.localizedTarget, locale)
    : null;
  if (!link || !destination) return new Response(null, { status: 404, headers });
  const route = routeIds.find((id) => routePath(id, locale) === destination.slice(3));
  if (route && !isRouteEnabled(route)) return new Response(null, { status: 404, headers });
  const url = new URL(request.url);
  const attribution = visitSchema.parse({
    path: `/go/${slug}`,
    locale,
    referrer: request.headers.get('referer')?.slice(0, 2048) ?? undefined,
    utmSource: url.searchParams.get('utm_source') ?? url.searchParams.get('from') ?? '',
    utmMedium: url.searchParams.get('utm_medium') ?? '',
    utmCampaign: url.searchParams.get('utm_campaign') ?? '',
  });
  if (
    portal.legal.analyticsEnabled &&
    analyticsAllowed(readCookie(request.headers, analyticsConsentCookie))
  ) {
    try {
      const rate = await checkWriteRateLimit(request.headers);
      if (rate.allowed) {
        await recordPageView(payload.db.drizzle, attribution);
        await payload.db.drizzle.execute(
          sql`UPDATE short_links SET clicks=coalesce(clicks,0)+1, updated_at=now() WHERE id=${link.id}`,
        );
      }
    } catch {
      // Analytics availability must not break the artist's bio link.
    }
  }
  const target = new URL(destination, request.url);
  target.search = url.search;
  return new Response(null, { status: 307, headers: { ...headers, location: target.toString() } });
}
