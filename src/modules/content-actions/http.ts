import 'server-only';

import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';

import { actionName } from './schema';
import { runContentAction } from './service';

export async function handleContentPost(request: Request, action: string) {
  try {
    const name = actionName.safeParse(action);
    if (!name.success) return Response.json({ error: 'validation' }, { status: 404 });
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { error: 'rateLimit' },
        {
          status: 429,
          headers: { 'retry-after': String(limit.retryAfterSeconds), 'cache-control': 'no-store' },
        },
      );
    return Response.json(
      await runContentAction(name.data, await readAuthJson(request), request.headers),
      { headers: { 'cache-control': 'private, no-store' } },
    );
  } catch (error) {
    const status =
      error instanceof AuthError
        ? error.status
        : typeof error === 'object' &&
            error &&
            'status' in error &&
            typeof error.status === 'number'
          ? error.status
          : 503;
    return Response.json(
      {
        error: error instanceof AuthError ? error.code : status === 404 ? 'missing' : 'unavailable',
      },
      { status, headers: { 'cache-control': 'private, no-store' } },
    );
  }
}
