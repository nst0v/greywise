import 'server-only';

import { addDataAndFileToRequest, AuthenticationError, headersWithCors } from 'payload';
import { z } from 'zod';

import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor } from '@/modules/admin-safety/second-factor';

import { AuthError } from './errors';
import { assertSameOrigin } from './http';
import { authenticatePassword } from './local-login';
import { issueSession, logoutSession, refreshSession, revokeAllSessions } from './sessions';

import type { PayloadRequest } from 'payload';

const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1).max(128),
});
function reply(req: PayloadRequest, body: Record<string, unknown>, cookie: string) {
  return Response.json(body, {
    headers: headersWithCors({
      req,
      headers: new Headers({ 'set-cookie': cookie, 'cache-control': 'no-store' }),
    }),
  });
}

export async function handleNativeLogin(req: PayloadRequest) {
  assertSameOrigin(req.headers);
  await addDataAndFileToRequest(req);
  const data = credentials.safeParse(req.data);
  if (!data.success) throw new AuthenticationError(req.t);
  const user = await authenticatePassword(req.payload, data.data, req.headers, req);
  if (needsSecondFactor(user)) {
    const challenge = await beginSecondFactor(req.payload, user, true);
    return reply(req, challenge.body, challenge.cookie);
  }
  const session = await issueSession(req.payload, user, true, req.headers);
  const removeToken = req.payload.collections.users?.config.auth.removeTokenFromResponses;
  return reply(
    req,
    {
      message: req.t('authentication:passed'),
      user,
      exp: session.exp,
      ...(!removeToken ? { token: session.token } : {}),
    },
    session.cookie,
  );
}

async function authenticatedUser(req: PayloadRequest) {
  const { user } = await req.payload.auth({ headers: req.headers });
  if (!user) throw new AuthenticationError(req.t);
  return user;
}
export async function handleNativeRefresh(req: PayloadRequest) {
  assertSameOrigin(req.headers);
  const user = await authenticatedUser(req);
  try {
    const session = await refreshSession(req.payload, user, req.headers);
    const removeToken = req.payload.collections.users?.config.auth.removeTokenFromResponses;
    return reply(
      req,
      {
        message: req.t('authentication:tokenRefreshSuccessful'),
        user,
        exp: session.exp,
        setCookie: true,
        ...(!removeToken ? { refreshedToken: session.token } : {}),
      },
      session.cookie,
    );
  } catch (error) {
    if (error instanceof AuthError) throw new AuthenticationError(req.t);
    throw error;
  }
}
export async function handleNativeLogout(req: PayloadRequest) {
  assertSameOrigin(req.headers);
  const user = await authenticatedUser(req);
  const allSessions = req.searchParams?.get('allSessions') === 'true';
  const session = allSessions
    ? await revokeAllSessions(req.payload, user)
    : await logoutSession(req.payload, user, req.headers);
  return reply(req, { message: req.t('authentication:logoutSuccessful') }, session.cookie);
}
