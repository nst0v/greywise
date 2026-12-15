import { NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { isEnabled } from '@/config/features';
import { isLegacyBlogHost } from '@/config/redirects';
import { defaultLocale, isLocale } from '@/i18n/config';
import { routing } from '@/i18n/routing';
import { contentSecurityPolicy } from '@/modules/security/csp';
import { fetchSitePolicy } from '@/modules/settings/edge-policy';
import { disabledPath } from '@/modules/settings/policy';

const localize = createMiddleware(routing);
const requestIdPattern = /^[a-zA-Z0-9_-]{1,64}$/;

// Replaced by Next/Vitest at build time; no server secrets enter the edge bundle.
declare const GREYWIESE_DEVELOPMENT: boolean;
declare const GREYWIESE_STORAGE_ORIGIN: string;

export async function middleware(request: NextRequest) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const policy = contentSecurityPolicy(
    nonce,
    GREYWIESE_STORAGE_ORIGIN,
    GREYWIESE_DEVELOPMENT,
    request.nextUrl.pathname === '/admin' || request.nextUrl.pathname.startsWith('/admin/'),
  );
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const response = await routeRequest(new NextRequest(request, { headers }));
  response.headers.set('content-security-policy', policy);
  return response;
}

async function routeRequest(request: NextRequest) {
  const suppliedRequestId = request.headers.get('x-request-id');
  const requestId =
    suppliedRequestId && requestIdPattern.test(suppliedRequestId)
      ? suppliedRequestId
      : crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  requestHeaders.set('x-site-pathname', request.nextUrl.pathname);
  requestHeaders.delete('x-legacy-source-path');
  requestHeaders.set(
    'x-content-preview',
    request.nextUrl.searchParams.get('preview') === '1' ? '1' : '0',
  );
  requestHeaders.delete('x-styleguide-locale');
  if (request.nextUrl.pathname === '/styleguide') {
    const requestedLocales = request.nextUrl.searchParams.getAll('locale');
    const requestedLocale = requestedLocales.length === 1 ? requestedLocales[0] : undefined;
    requestHeaders.set(
      'x-styleguide-locale',
      requestedLocale && isLocale(requestedLocale) ? requestedLocale : defaultLocale,
    );
  }
  const prefix = request.nextUrl.pathname.split('/')[1] ?? '';
  const [, , section, shopPage] = request.nextUrl.pathname.split('/');
  const apiFeatures = {
    chat: 'chat',
    polls: 'polls',
    questions: 'questions',
    forum: 'forum',
    fans: shopPage === 'pins' ? 'fans' : 'fanUploads',
    badges: 'fans',
    music: 'music',
    shop: 'shop',
  } as const;
  const mediaFeature =
    prefix === 'api' && section === 'media'
      ? ({ audio: 'music', video: 'watch', gallery: 'fanUploads' } as const)[
          shopPage as 'audio' | 'video' | 'gallery'
        ]
      : undefined;
  const apiFeature =
    prefix === 'api' && section && Object.hasOwn(apiFeatures, section)
      ? apiFeatures[section as keyof typeof apiFeatures]
      : mediaFeature;
  if (
    (isLocale(prefix) && !['auth', 'maintenance', 'not-found'].includes(section ?? '')) ||
    apiFeature
  ) {
    try {
      const policy = await fetchSitePolicy();
      if (apiFeature) {
        if (
          policy.maintenanceMode ||
          !policy.features[apiFeature] ||
          ((section === 'fans' || (section === 'media' && shopPage === 'gallery')) &&
            !policy.features.fans) ||
          (section === 'fans' &&
            ['contests', 'vote'].includes(shopPage ?? '') &&
            !policy.features.contests)
        )
          return NextResponse.json(
            { error: 'unavailable' },
            { status: 404, headers: { 'cache-control': 'no-store', 'x-request-id': requestId } },
          );
      } else if (policy.maintenanceMode || disabledPath(request.nextUrl.pathname, policy)) {
        const destination = request.nextUrl.clone();
        destination.pathname = `/${prefix}/${policy.maintenanceMode ? 'maintenance' : 'not-found'}`;
        requestHeaders.set('x-next-intl-locale', prefix);
        const response = NextResponse.rewrite(destination, {
          status: policy.maintenanceMode ? 503 : 404,
          request: { headers: requestHeaders },
        });
        response.headers.set('x-request-id', requestId);
        response.headers.set('cache-control', 'no-store');
        if (policy.maintenanceMode) response.headers.set('retry-after', '300');
        return response;
      }
    } catch {
      return new NextResponse(null, {
        status: 503,
        headers: { 'retry-after': '5', 'x-request-id': requestId },
      });
    }
  }
  if (
    isLocale(prefix) &&
    section === 'shop' &&
    (!isEnabled('shop') ||
      (!isEnabled('shopCheckout') && ['cart', 'checkout', 'orders'].includes(shopPage ?? '')))
  ) {
    const missing = request.nextUrl.clone();
    missing.pathname = `/${prefix}/not-found`;
    requestHeaders.set('x-next-intl-locale', prefix);
    const response = NextResponse.rewrite(missing, {
      status: 404,
      request: { headers: requestHeaders },
    });
    response.headers.set('x-request-id', requestId);
    return response;
  }
  // The root is negotiated in a Node route so authenticated preferences come from
  // the current database document, rather than trusting a cookie or a stale JWT.
  // Unsupported prefixes go directly to the application's 404 boundary.
  const isLegacyHost = isLegacyBlogHost(request.headers.get('host') ?? request.nextUrl.host);
  const legacy =
    !isLocale(prefix) &&
    (isLegacyHost ||
      (Boolean(prefix) &&
        ![
          'api',
          'admin',
          'go',
          'styleguide',
          'sitemap',
          'sitemap.xml',
          'robots.txt',
          '_next',
        ].includes(prefix)));
  const legacyUrl = request.nextUrl.clone();
  legacyUrl.pathname = '/api/content/legacy';
  if (legacy)
    requestHeaders.set('x-legacy-source-path', request.nextUrl.pathname + request.nextUrl.search);
  const response = legacy
    ? NextResponse.rewrite(legacyUrl, { request: { headers: requestHeaders } })
    : !isLocale(prefix)
      ? NextResponse.next({ request: { headers: requestHeaders } })
      : localize(new NextRequest(request, { headers: requestHeaders }));

  response.headers.set('x-request-id', requestId);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|fonts/|demo-frames/|events/[a-z]+\\.webp$|music/OLAK5uy_[a-zA-Z0-9_-]{33}\\.webp$|sw\\.js$|manifest\\.webmanifest$|offline/).*)',
  ],
};
