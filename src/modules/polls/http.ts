import 'server-only';

import { isEnabled } from '@/config/features';
import { logger } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';
import { readAuthJson } from '@/modules/auth/http';
import { assertSameOrigin } from '@/modules/security/origin';

import { castVote, setEditorPick } from './write';

export async function handlePollWrite(request: Request, action: 'vote' | 'pick') {
  const headers = new Headers({ 'cache-control': 'private, no-store' });
  try {
    if (action === 'vote' ? !isEnabled('polls') : !isEnabled('fans') || !isEnabled('fanUploads'))
      throw new AuthError('forbidden', 404);
    assertSameOrigin(request.headers);
    const rate = await checkWriteRateLimit(request.headers);
    if (!rate.allowed) {
      headers.set('Retry-After', String(rate.retryAfterSeconds));
      throw new AuthError('rateLimit', 429);
    }
    const input = await readAuthJson(request, 1024);
    const command = action === 'vote' ? castVote : setEditorPick;
    return Response.json(await command(input, request.headers), { headers });
  } catch (error) {
    if (error instanceof AuthError)
      return Response.json({ error: error.code }, { status: error.status, headers });
    logger.error({ err: error }, 'Participation request failed');
    return Response.json({ error: 'unavailable' }, { headers, status: 503 });
  }
}
