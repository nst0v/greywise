import 'server-only';

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { generateCookie, parseCookies } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { isLocale, locales } from '@/i18n/config';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getReadyRedis } from '@/lib/redis';
import { needsSecondFactor } from '@/modules/admin-safety/navigation';
import { beginSecondFactor } from '@/modules/admin-safety/second-factor';

import { AuthError } from './errors';
import { requireUser } from './guards';
import { providerNext, resolveProviderIdentity } from './providers';
import { checkAuthRateLimit } from './rate-limit';
import { issueSession } from './sessions';

const stateSchema = z.object({
  verifier: z.string().min(43),
  locale: z.enum(locales),
  linkUserId: z.number().optional(),
});
const callbackSchema = z.object({
  code: z.string().min(1).max(4096),
  state: z.string().regex(/^[a-f0-9]{64}$/u),
  device_id: z.string().min(1).max(256),
});
const tokenSchema = z.object({ access_token: z.string().min(1), state: z.string() });
const profileSchema = z.object({
  user: z.object({ user_id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/u)]) }),
});
function assertVkConfigured() {
  if (!isEnabled('authVk')) throw new AuthError('forbidden', 404);
  if (!env.VK_CLIENT_ID || !env.VK_REDIRECT_URI) throw new AuthError('unavailable', 503);
  return { clientId: env.VK_CLIENT_ID, redirectUri: env.VK_REDIRECT_URI };
}
function stateCookie(value: string, seconds: number, name = 'vk-state') {
  const cookie = generateCookie({
    name,
    value,
    httpOnly: true,
    sameSite: 'Lax',
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith('https://'),
    path: '/api/auth/vk',
    maxAge: seconds,
    returnCookieAsObject: false,
  });
  if (typeof cookie !== 'string') throw new AuthError('unavailable', 503);
  return cookie;
}
export function pkceChallenge(verifier: string) {
  return createHash('sha256').update(verifier).digest('base64url');
}
export async function startVkLogin(request: Request) {
  const config = assertVkConfigured();
  const params = new URL(request.url).searchParams;
  const locale = z.enum(locales).catch('ru').parse(params.get('locale'));
  const user = params.get('link') === '1' ? (await requireUser(request.headers)).user : undefined;
  await checkAuthRateLimit(request.headers);
  const state = randomBytes(32).toString('hex');
  const verifier = randomBytes(48).toString('base64url');
  const redis = await getReadyRedis();
  await redis.set(
    `auth:vk:state:${state}`,
    JSON.stringify({ verifier, locale, ...(user ? { linkUserId: user.id } : {}) }),
    'EX',
    300,
  );
  const url = new URL('https://id.vk.ru/authorize');
  for (const [key, value] of Object.entries({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    state,
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: 's256',
    scope: '',
  }))
    url.searchParams.set(key, value);
  const response = new Response(null, {
    status: 302,
    headers: { location: url.toString(), 'cache-control': 'no-store' },
  });
  response.headers.append('set-cookie', stateCookie(state, 300));
  response.headers.append('set-cookie', stateCookie(locale, 300, 'vk-locale'));
  return response;
}
async function vkPost(path: string, values: Record<string, string>) {
  const response = await fetch(`https://id.vk.ru/oauth2/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(values),
    signal: AbortSignal.timeout(5_000),
    cache: 'no-store',
  });
  if (!response.ok) throw new AuthError('credentials', 401);
  return response.json() as Promise<unknown>;
}
export async function finishVkLogin(request: Request) {
  const config = assertVkConfigured();
  const input = callbackSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!input.success) throw new AuthError('validation');
  const cookie = parseCookies(request.headers).get('vk-state');
  if (
    !cookie ||
    cookie.length !== input.data.state.length ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(input.data.state))
  )
    throw new AuthError('forbidden', 403);
  const redis = await getReadyRedis();
  const raw = await redis.getdel(`auth:vk:state:${input.data.state}`);
  if (!raw) throw new AuthError('expired');
  const state = stateSchema.parse(JSON.parse(raw));
  if (state.linkUserId && (await requireUser(request.headers)).user.id !== state.linkUserId)
    throw new AuthError('forbidden', 403);
  const token = tokenSchema.parse(
    await vkPost('auth', {
      grant_type: 'authorization_code',
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      code: input.data.code,
      device_id: input.data.device_id,
      state: input.data.state,
      code_verifier: state.verifier,
    }),
  );
  if (token.state !== input.data.state) throw new AuthError('forbidden', 403);
  const profile = profileSchema.parse(
    await vkPost('user_info', { client_id: config.clientId, access_token: token.access_token }),
  );
  const payload = await getPayloadClient();
  const user = await resolveProviderIdentity(payload, {
    provider: 'vk',
    id: String(profile.user.user_id),
    locale: state.locale,
    linkUserId: state.linkUserId,
  });
  const response = new Response(null, {
    status: 302,
    headers: {
      location: new URL(
        providerNext(state.locale, user, Boolean(state.linkUserId)),
        env.NEXT_PUBLIC_SITE_URL,
      ).toString(),
      'cache-control': 'no-store',
    },
  });
  response.headers.append('set-cookie', stateCookie('', 0));
  response.headers.append('set-cookie', stateCookie('', 0, 'vk-locale'));
  if (!state.linkUserId && needsSecondFactor(user)) {
    const challenge = await beginSecondFactor(payload, user, true);
    response.headers.set(
      'location',
      new URL(challenge.body.next, env.NEXT_PUBLIC_SITE_URL).toString(),
    );
    response.headers.append('set-cookie', challenge.cookie);
    return response;
  }
  if (!state.linkUserId)
    response.headers.append(
      'set-cookie',
      (await issueSession(payload, user, true, request.headers)).cookie,
    );
  return response;
}

export function vkFailure(error: unknown, request: Request) {
  const known = error instanceof AuthError ? error : new AuthError('unavailable', 503);
  if (known.status === 404) return Response.json({ ok: false, error: known.code }, { status: 404 });
  const selected = parseCookies(request.headers).get('vk-locale');
  const locale = selected && isLocale(selected) ? selected : 'ru';
  const url = new URL(`/${locale}/auth/login`, env.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set('error', known.code);
  const response = new Response(null, {
    status: 302,
    headers: { location: url.toString(), 'cache-control': 'no-store' },
  });
  response.headers.append('set-cookie', stateCookie('', 0));
  response.headers.append('set-cookie', stateCookie('', 0, 'vk-locale'));
  return response;
}
