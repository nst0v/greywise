import { createRequestLogger, getRequestId } from '@/lib/logger';
import { healthProbes } from '@/modules/health/probes';
import { checkHealth } from '@/modules/health/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Deliberately anonymous, read-only readiness endpoint. No credentials or failure details.
export async function GET(request: Request): Promise<Response> {
  const requestId = getRequestId(request.headers);
  const log = createRequestLogger(requestId);
  const startedAt = performance.now();
  const report = await checkHealth(healthProbes, (dependency) => {
    log.warn({ dependency }, 'Readiness probe failed');
  });
  const statusCode = report.status === 'ok' ? 200 : 503;
  log.info(
    { method: 'GET', path: '/api/health', statusCode, durationMs: performance.now() - startedAt },
    'Request completed',
  );
  return Response.json(report, {
    status: statusCode,
    headers: { 'cache-control': 'no-store', 'x-request-id': requestId },
  });
}
