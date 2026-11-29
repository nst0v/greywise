import { NextRequest, NextResponse } from 'next/server';

import { getPathname } from '@/i18n/navigation';
import { resolveEntryLocale } from '@/modules/i18n/entry';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = await resolveEntryLocale({
    headers: request.headers,
    cookieLocale: request.cookies.get('NEXT_LOCALE')?.value,
    hasAuthentication: request.cookies.has('payload-token') || request.headers.has('authorization'),
  });
  const destination = new URL(getPathname({ locale, href: '/' }), request.url);
  destination.search = request.nextUrl.search;
  const response = NextResponse.redirect(destination, 302);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Vary', 'Cookie, Accept-Language');
  return response;
}
