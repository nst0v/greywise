import 'server-only';

import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';

import { PaymentError } from './schema';
import { runPaymentAction } from './service';
import { PaymentProviderError } from './types';

export async function handlePaymentPost(request: Request, action: string) {
  try {
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { ok: false, error: 'rateLimit' },
        {
          status: 429,
          headers: { 'retry-after': String(limit.retryAfterSeconds), 'cache-control': 'no-store' },
        },
      );
    return Response.json(
      await runPaymentAction(action, await readAuthJson(request), request.headers),
      { headers: { 'cache-control': 'private, no-store' } },
    );
  } catch (error) {
    const known = error instanceof PaymentError || error instanceof AuthError;
    const status = known
      ? error.status
      : error instanceof PaymentProviderError
        ? 503
        : typeof error === 'object' &&
            error &&
            'status' in error &&
            typeof error.status === 'number'
          ? error.status
          : 503;
    return Response.json(
      { ok: false, error: known ? error.code : status === 404 ? 'missing' : 'unavailable' },
      { status, headers: { 'cache-control': 'private, no-store' } },
    );
  }
}
