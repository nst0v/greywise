import 'server-only';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { readBoundedBody } from '@/modules/security/request-body';

import { runForumAction, uploadForumImage } from './mutations';
import { runForumRead } from './read';
import { forumActionName } from './schemas';

export const forumNoStore = {
  'cache-control': 'private, no-store',
  vary: 'Cookie, Authorization',
  'x-content-type-options': 'nosniff',
};
export function forumError(error: unknown): Response {
  const status =
    error instanceof AuthError
      ? error.status
      : typeof error === 'object' && error && typeof Reflect.get(error, 'status') === 'number'
        ? Number(Reflect.get(error, 'status'))
        : 503;
  if (status >= 500) logger.error({ err: error }, 'Forum request failed');
  return Response.json(
    {
      error:
        error instanceof AuthError
          ? error.code
          : status === 404
            ? 'missing'
            : status === 400
              ? 'validation'
              : 'unavailable',
    },
    { status, headers: forumNoStore },
  );
}
export async function handleForumGet(request: Request, action: string): Promise<Response> {
  try {
    return Response.json(
      await runForumRead(
        action,
        Object.fromEntries(new URL(request.url).searchParams),
        request.headers,
      ),
      { headers: forumNoStore },
    );
  } catch (error) {
    return forumError(error);
  }
}
export async function handleForumPost(request: Request, action: string): Promise<Response> {
  try {
    if (!isEnabled('forum')) throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { error: 'rateLimit' },
        {
          status: 429,
          headers: { ...forumNoStore, 'retry-after': String(limit.retryAfterSeconds) },
        },
      );
    if (action === 'upload') {
      const body = await readBoundedBody(request, 11 * 1024 * 1024);
      const bounded = new Request(request.url, {
        method: 'POST',
        headers: { 'content-type': request.headers.get('content-type') ?? '' },
        body: new Uint8Array(body),
      });
      return Response.json(await uploadForumImage(await bounded.formData(), request.headers), {
        headers: forumNoStore,
      });
    }
    const name = forumActionName.safeParse(action);
    if (!name.success) throw new AuthError('forbidden', 404);
    return Response.json(
      await runForumAction(name.data, await readAuthJson(request), request.headers),
      { headers: forumNoStore },
    );
  } catch (error) {
    return forumError(error);
  }
}
