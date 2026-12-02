import { NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { defaultLocale, isLocale } from '@/i18n/config';
import { routing } from '@/i18n/routing';

const localize = createMiddleware(routing);
const requestIdPattern = /^[a-zA-Z0-9_-]{1,64}$/;

export function middleware(request: NextRequest) {
  const suppliedRequestId = request.headers.get('x-request-id');
  const requestId =
    suppliedRequestId && requestIdPattern.test(suppliedRequestId)
      ? suppliedRequestId
      : crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  requestHeaders.set('x-site-pathname', request.nextUrl.pathname);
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
  // The root is negotiated in a Node route so authenticated preferences come from
  // the current database document, rather than trusting a cookie or a stale JWT.
  // Unsupported prefixes go directly to the application's 404 boundary.
  const response = !isLocale(prefix)
    ? NextResponse.next({ request: { headers: requestHeaders } })
    : localize(new NextRequest(request, { headers: requestHeaders }));

  response.headers.set('x-request-id', requestId);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
