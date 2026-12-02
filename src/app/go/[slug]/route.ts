import { NextResponse } from 'next/server';

import { isRouteEnabled, routePath, type RouteId } from '@/config/routes';
import { defaultLocale } from '@/i18n/config';

const shortLinks = { music: 'music', club: 'fans', courses: 'courses' } as const satisfies Record<
  string,
  RouteId
>;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = Object.entries(shortLinks).find(([key]) => key === slug);
  if (!entry || !isRouteEnabled(entry[1])) return new Response(null, { status: 404 });
  const destination = new URL(request.url);
  destination.pathname = `/${defaultLocale}${routePath(entry[1], defaultLocale)}`;
  return NextResponse.redirect(destination, 307);
}
