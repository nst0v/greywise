import 'server-only';

import { APIError } from 'payload';

import { createRequestLogger, getRequestId } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';

import ru from '../../../messages/ru/admin-lite.json';
import uk from '../../../messages/uk/admin-lite.json';

export async function protectServerAction<T>(
  headers: Headers,
  action: () => Promise<T>,
): Promise<T> {
  const messages = /(?:^|;\s*)payload-lng=uk(?:;|$)/u.test(headers.get('cookie') ?? '') ? uk : ru;
  const log = createRequestLogger(getRequestId(headers));
  let limit;
  try {
    limit = await checkWriteRateLimit(headers);
  } catch {
    log.warn({ dependency: 'redis' }, 'Admin action rate limiter unavailable');
    throw new APIError(messages.errors.unavailable, 503);
  }
  if (!limit.allowed) throw new APIError(messages.errors.rateLimit, 429);
  return action();
}
