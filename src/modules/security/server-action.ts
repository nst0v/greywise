import 'server-only';

import { APIError } from 'payload';

import { getAdminMessages } from '@/i18n/admin';
import { createRequestLogger, getRequestId } from '@/lib/logger';
import { checkWriteRateLimit } from '@/lib/rate-limit';

import { assertSameOrigin } from './origin';

export async function protectServerAction<T>(
  headers: Headers,
  action: () => Promise<T>,
): Promise<T> {
  assertSameOrigin(headers);
  const language = /(?:^|;\s*)payload-lng=([^;]*)(?:;|$)/u.exec(headers.get('cookie') ?? '')?.[1];
  const messages = getAdminMessages(language);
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
