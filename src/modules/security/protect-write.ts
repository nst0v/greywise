import 'server-only';

import { createRequestLogger, getRequestId } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';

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
    try {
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
    } catch {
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
