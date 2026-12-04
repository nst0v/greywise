import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { assertSameOrigin, readAuthJson } from '@/modules/auth/http';
import { submitCopyrightNotice } from '@/modules/legal/copyright';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const headers = { 'cache-control': 'private, no-store' };
  try {
    assertSameOrigin(request.headers);
    const limit = await checkWriteRateLimit(request.headers);
    if (!limit.allowed)
      return Response.json(
        { error: 'rateLimit' },
        { status: 429, headers: { ...headers, 'retry-after': String(limit.retryAfterSeconds) } },
      );
    return Response.json(
      await submitCopyrightNotice(await readAuthJson(request), request.headers),
      { headers },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof AuthError ? error.code : 'unavailable' },
      { status: error instanceof AuthError ? error.status : 503, headers },
    );
  }
}
