import 'server-only';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';

import { pinLookup } from './schema';
import { getPinPage, saveFanMapPin } from './server';

const noStore = { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' };
function mapError(error: unknown, headers: HeadersInit = noStore) {
  if (error instanceof AuthError)
    return Response.json({ error: error.code }, { status: error.status, headers });
  logger.error({ err: error }, 'Fan map request failed');
  return Response.json({ error: 'unavailable' }, { headers, status: 503 });
}

export async function handleFanMapRead(request: Request) {
  try {
    if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
    const params = new URL(request.url).searchParams;
    const input = Object.fromEntries(params);
    const query = pinLookup.safeParse(input);
    if (!query.success || Object.keys(input).length !== params.size)
      throw new AuthError('validation', 400);
    return Response.json(await getPinPage(request.headers, query.data), { headers: noStore });
  } catch (error) {
    return mapError(error);
  }
}

export async function handleFanMapWrite(request: Request) {
  const headers = new Headers(noStore);
  try {
    if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed) {
      headers.set('Retry-After', String(rate.retryAfterSeconds));
      throw new AuthError('rateLimit', 429);
    }
    const input = await readAuthJson(request, 2048);
    return Response.json(await saveFanMapPin(request.headers, input), { headers });
  } catch (error) {
    return mapError(error, headers);
  }
}
