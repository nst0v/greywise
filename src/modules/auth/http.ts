import 'server-only';

import { z } from 'zod';

import { env } from '@/lib/env';
import { handleUnifiedTelegramWebhook } from '@/modules/notifications/telegram';
import { readBoundedBody, RequestBodyError } from '@/modules/security/request-body';

import { AuthError } from './errors';
import { authSchemas } from './schema';
import { runAuthAction } from './service';

export function assertSameOrigin(headers: Headers) {
  const origin = headers.get('origin');
  if (origin !== new URL(env.NEXT_PUBLIC_SITE_URL).origin) throw new AuthError('forbidden', 403);
}
export async function readAuthJson(request: Request, maximum = 16384) {
  try {
    return JSON.parse(
      Buffer.from(await readBoundedBody(request, maximum)).toString('utf8'),
    ) as unknown;
  } catch (error) {
    if (error instanceof RequestBodyError) throw new AuthError('validation', error.status);
    throw new AuthError('validation');
  }
}

export async function handleAuthPost(request: Request, action: string) {
  try {
    if (action === 'telegram-webhook')
      return Response.json(
        await handleUnifiedTelegramWebhook(await readAuthJson(request), request.headers),
      );
    assertSameOrigin(request.headers);
    const parsedAction = z
      .enum(Object.keys(authSchemas) as [keyof typeof authSchemas, ...(keyof typeof authSchemas)[]])
      .safeParse(action);
    if (!parsedAction.success)
      return Response.json({ ok: false, error: 'validation' }, { status: 404 });
    const result = await runAuthAction(
      parsedAction.data,
      await readAuthJson(request),
      request.headers,
    );
    const response = Response.json(result.body, { headers: { 'cache-control': 'no-store' } });
    if ('cookie' in result && typeof result.cookie === 'string')
      response.headers.append('set-cookie', result.cookie);
    if ('extraCookies' in result && Array.isArray(result.extraCookies))
      for (const cookie of result.extraCookies) response.headers.append('set-cookie', cookie);
    return response;
  } catch (error) {
    const known = error instanceof AuthError ? error : new AuthError('unavailable', 503);
    return Response.json(
      { ok: false, error: known.code },
      {
        status: known.status,
        headers: {
          'cache-control': 'no-store',
          ...(known.code === 'rateLimit' ? { 'retry-after': '60' } : {}),
        },
      },
    );
  }
}
