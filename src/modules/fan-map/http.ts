import 'server-only';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';

import { saveFanMapPin } from './server';

export async function handleFanMapWrite(request: Request) {
  const headers = new Headers({
    'cache-control': 'private, no-store',
    vary: 'Cookie, Authorization',
  });
  try {
    if (!isEnabled('fans')) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed) {
      headers.set('Retry-After', String(rate.retryAfterSeconds));
      throw new AuthError('rateLimit', 429);
    }
    const input = await readAuthJson(request, 512);
    return Response.json(await saveFanMapPin(request.headers, input), { headers });
  } catch (error) {
    if (error instanceof AuthError)
      return Response.json({ error: error.code }, { status: error.status, headers });
    logger.error({ err: error }, 'Fan map update failed');
    return Response.json({ error: 'unavailable' }, { headers, status: 503 });
  }
}
