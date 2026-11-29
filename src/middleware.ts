import { NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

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
  const isInternal = /^\/(?:admin|api|_next)(?:\/|$)/.test(request.nextUrl.pathname);
  const response = isInternal
    ? NextResponse.next({ request: { headers: requestHeaders } })
    : localize(new NextRequest(request, { headers: requestHeaders }));

  response.headers.set('x-request-id', requestId);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
