import { env } from '@/lib/env';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor, completeSecondFactor } from '@/modules/admin-safety/second-factor';
import { encryptTotp, newTotpSecret, totpCode } from '@/modules/admin-safety/totp';
import { readSessionClaims } from '@/modules/auth/claims';
import { issueSession } from '@/modules/auth/sessions';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export async function issueFixtureSession(
  payload: Payload,
  user: User,
  remember: boolean,
  headers: Headers,
  unusedToken?: string,
) {
  if (!needsSecondFactor(user)) return issueSession(payload, user, remember, headers, unusedToken);
  if (
    env.NODE_ENV === 'production' ||
    !user.email.endsWith('.invalid') ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(env.DATABASE_URI).hostname)
  )
    throw new Error('Second-factor fixtures require a synthetic user in a local database.');
  const secret = newTotpSecret();
  await payload.db.updateOne({
    collection: 'users',
    id: user.id,
    data: {
      totpEnabled: true,
      totpSecret: encryptTotp(secret, payload.secret),
      totpLastCounter: -1,
    },
    returning: false,
  });
  const challenge = await beginSecondFactor(payload, user, remember);
  const requestHeaders = new Headers(headers);
  requestHeaders.set('cookie', challenge.cookie.split(';')[0] ?? '');
  const result = await completeSecondFactor(
    payload,
    requestHeaders,
    totpCode(secret, Math.floor(Date.now() / 30_000)),
  );
  const token = result.cookie.split(';')[0]?.split('=')[1];
  const claims = readSessionClaims(token);
  if (!token || !claims) throw new Error('Expected a verified fixture session.');
  return { cookie: result.cookie, token, exp: claims.exp };
}
