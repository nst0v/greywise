import { getPayloadClient } from '@/lib/payload';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import {
  unsubscribeShopInterest,
  verifyInterestUnsubscribeToken,
} from '@/modules/notifications/interest-unsubscribe';
import { unsubscribePage } from '@/modules/notifications/unsubscribe';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'none'; form-action 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'",
};

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  const parsed = verifyInterestUnsubscribeToken(token);
  return new Response(
    unsubscribePage(
      parsed?.locale ?? 'ru',
      parsed ? 'confirm' : 'invalid',
      parsed
        ? `/api/notifications/interest-unsubscribe?token=${encodeURIComponent(token)}`
        : undefined,
    ),
    { status: parsed ? 200 : 400, headers },
  );
}

export async function POST(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get('token') ?? '';
    if (!verifyInterestUnsubscribeToken(token))
      return new Response(unsubscribePage('ru', 'invalid'), { status: 400, headers });
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed)
      return new Response(null, {
        status: 429,
        headers: { 'retry-after': String(rate.retryAfterSeconds) },
      });
    await readBoundedBody(request, 1024);
    const locale = await unsubscribeShopInterest(await getPayloadClient(), token);
    return new Response(unsubscribePage(locale ?? 'ru', locale ? 'done' : 'invalid'), {
      status: locale ? 200 : 400,
      headers,
    });
  } catch (error) {
    return new Response(null, {
      status: error instanceof RequestBodyError ? error.status : 503,
      headers: { 'retry-after': '60' },
    });
  }
}
