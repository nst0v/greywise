import 'server-only';

import { createRequestLogger, getRequestId } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { checkAuthRateLimit } from '@/modules/auth/rate-limit';

import { assertSameOrigin } from './origin';
import { readBoundedBody, RequestBodyError } from './request-body';

export type RestHandler = (
  request: Request,
  args: { params: Promise<{ slug?: string[] }> },
) => Promise<Response>;

export function protectWrite(handler: RestHandler): RestHandler {
  return async (request, args) => {
    const requestId = getRequestId(request.headers);
    const log = createRequestLogger(requestId);
    const params = await args.params;
    // Bootstrap is a local CLI operation; anonymous first-register must never create staff.
    if (params.slug?.includes('first-register')) {
      return Response.json(
        { error: 'registration_disabled' },
        { status: 403, headers: { 'x-request-id': requestId } },
      );
    }
    // Payload's reset operation skips plaintext collection hooks; the portal validates first.
    if (params.slug?.[0] === 'users' && params.slug[1] === 'reset-password') {
      return Response.json({ error: 'use_portal_reset' }, { status: 403 });
    }
    try {
      assertSameOrigin(request.headers);
      if (
        params.slug?.[0] === 'users' &&
        ['login', 'forgot-password', 'reset-password', 'verify'].includes(params.slug[1] ?? '')
      ) {
        const bytes = await readBoundedBody(request, 16_384);
        let body: unknown;
        try {
          body = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
          body = null;
        }
        if (request.body) request = new Request(request, { body: Buffer.from(bytes) });
        const email: unknown =
          body && typeof body === 'object' ? Reflect.get(body, 'email') : undefined;
        await checkAuthRateLimit(request.headers, typeof email === 'string' ? email : undefined);
      } else if (
        request.headers.get('content-type')?.split(';')[0]?.trim() === 'application/json'
      ) {
        const bytes = await readBoundedBody(request, 1024 * 1024);
        if (request.body) request = new Request(request, { body: Buffer.from(bytes) });
      }
      const rateLimit = await checkWriteRateLimit(request.headers);
      if (!rateLimit.allowed) {
        return Response.json(
          { error: 'rate_limit_exceeded' },
          {
            status: 429,
            headers: {
              'retry-after': String(rateLimit.retryAfterSeconds),
              'x-request-id': requestId,
            },
          },
        );
      }
    } catch (error) {
      if (error instanceof AuthError && error.status === 403)
        return Response.json(
          { error: 'forbidden' },
          { status: 403, headers: { 'x-request-id': requestId } },
        );
      if (error instanceof RequestBodyError)
        return Response.json({ error: 'invalid_input' }, { status: 413 });
      if (error instanceof Error && Reflect.get(error, 'status') === 429) {
        return Response.json(
          { error: 'rate_limit_exceeded' },
          { status: 429, headers: { 'retry-after': '60', 'x-request-id': requestId } },
        );
      }
      log.warn({ dependency: 'redis' }, 'Write rate limiter unavailable');
      return Response.json(
        { error: 'temporarily_unavailable' },
        { status: 503, headers: { 'retry-after': '5', 'x-request-id': requestId } },
      );
    }
    const response = await handler(request, args);
    response.headers.set('x-request-id', requestId);
    return response;
  };
}
