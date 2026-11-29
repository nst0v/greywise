import 'server-only';

import { createRequestLogger, getRequestId } from './logger';

export function withRequestLogging<Args>(
  handler: (request: Request, args: Args) => Promise<Response>,
): (request: Request, args: Args) => Promise<Response> {
  return async (request, args) => {
    const requestId = getRequestId(request.headers);
    const log = createRequestLogger(requestId);
    const headers = new Headers(request.headers);
    headers.set('x-request-id', requestId);
    const correlatedRequest = new Request(request, { headers });
    const startedAt = performance.now();
    const context = { method: request.method, path: new URL(request.url).pathname };
    try {
      const response = await handler(correlatedRequest, args);
      response.headers.set('x-request-id', requestId);
      log.info(
        { ...context, statusCode: response.status, durationMs: performance.now() - startedAt },
        'Request completed',
      );
      return response;
    } catch (error) {
      log.error(
        { ...context, statusCode: 500, durationMs: performance.now() - startedAt },
        'Request failed',
      );
      throw error;
    }
  };
}
