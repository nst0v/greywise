import { isLegacyBlogHost, legacyBlogLocale, legacyBlogRedirects } from '@/config/redirects';
import { resolveRoute } from '@/config/routes';
import { env } from '@/lib/env';
import { resolveLegacyRedirect } from '@/modules/migration/redirects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const source = request.headers.get('x-legacy-source-path');
  const pathname = source?.split('?')[0] ?? url.searchParams.get('pathname') ?? '';
  if (!source) url.searchParams.delete('pathname');
  const query = source?.includes('?')
    ? source.slice(source.indexOf('?') + 1)
    : url.searchParams.toString();
  const identifying = new URLSearchParams(query);
  for (const key of [...identifying.keys()]) {
    if (
      key.toLowerCase().startsWith('utm_') ||
      ['fbclid', 'gclid', 'igshid'].includes(key.toLowerCase())
    )
      identifying.delete(key);
  }
  const candidates = [
    ...new Set([
      query ? `${pathname}?${query}` : pathname,
      identifying.size ? `${pathname}?${identifying}` : pathname,
      pathname,
    ]),
  ];
  let target: string | null = null;
  for (const candidate of candidates) {
    target = await resolveLegacyRedirect(candidate);
    if (target) break;
  }
  const oldHost = isLegacyBlogHost(request.headers.get('host') ?? '');
  const fallback = oldHost
    ? legacyBlogRedirects.find(
        (rule) => rule.source === pathname && resolveRoute(rule.destination, legacyBlogLocale),
      )
    : undefined;
  const destination = target ?? (fallback ? `/${legacyBlogLocale}${fallback.destination}` : null);
  if (!destination) return new Response(null, { status: 404 });
  const next = new URL(destination, env.NEXT_PUBLIC_SITE_URL);
  next.search = query;
  return new Response(null, {
    status: 301,
    headers: { location: next.toString(), 'cache-control': 'no-store' },
  });
}
