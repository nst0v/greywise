import 'server-only';

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';

export function assertSameOrigin(headers: Headers) {
  if (headers.get('origin') !== new URL(env.NEXT_PUBLIC_SITE_URL).origin)
    throw new AuthError('forbidden', 403);
}
