import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';

import { portal } from '@/config/portal';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { analyticsAllowed } from '@/modules/legal/analytics-consent';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import {
  analyticsConsentCookie,
  analyticsCookie,
  readCookie,
  retentionDays,
  visitSchema,
  visitorTokenSchema,
} from './schema';
import { analyticsHash, recordVisit } from './storage';

const result = (status: number) =>
  new Response(null, { status, headers: { 'cache-control': 'private, no-store' } });
export async function handleAnalyticsVisit(request: Request) {
  if (!portal.legal.analyticsEnabled) return result(404);
  if (request.headers.get('origin') !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    return result(403);
  const allowed = analyticsAllowed(readCookie(request.headers, analyticsConsentCookie));
  if (!allowed) return result(204);
  try {
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed) return result(429);
    const parsed = visitSchema.safeParse(
      JSON.parse(new TextDecoder().decode(await readBoundedBody(request, 4096))),
    );
    if (!parsed.success) return result(400);
    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers: request.headers });
    const candidate = visitorTokenSchema.safeParse(readCookie(request.headers, analyticsCookie));
    const token = candidate.success ? candidate.data : randomUUID();
    const country =
      env.TRUST_PROXY_HEADERS &&
      /^[A-Z]{2}$/u.test(request.headers.get('x-vercel-ip-country') ?? '')
        ? (request.headers.get('x-vercel-ip-country') ?? '')
        : '';
    await recordVisit(payload, parsed.data, token, user, country);
    const response = result(204);
    if (!candidate.success)
      response.headers.set(
        'set-cookie',
        `${analyticsCookie}=${token}; Path=/; Max-Age=${retentionDays * 86400}; HttpOnly; SameSite=Lax${env.NEXT_PUBLIC_SITE_URL.startsWith('https:') ? '; Secure' : ''}`,
      );
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return result(400);
    if (error instanceof RequestBodyError) return result(error.status);
    return result(503);
  }
}

export async function revokeAnalytics(request: Request) {
  if (request.headers.get('origin') !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    return result(403);
  try {
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed) return result(429);
    const token = visitorTokenSchema.safeParse(readCookie(request.headers, analyticsCookie));
    if (token.success) {
      const payload = await getPayloadClient();
      const hash = analyticsHash('visitor', token.data);
      await payload.db.drizzle.execute(sql`DELETE FROM analytics_days WHERE visitor_hash=${hash}`);
      await payload.db.drizzle.execute(
        sql`DELETE FROM analytics_visitors WHERE visitor_hash=${hash}`,
      );
    }
    const response = result(204);
    response.headers.set(
      'set-cookie',
      `${analyticsCookie}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${env.NEXT_PUBLIC_SITE_URL.startsWith('https:') ? '; Secure' : ''}`,
    );
    return response;
  } catch {
    return result(503);
  }
}
