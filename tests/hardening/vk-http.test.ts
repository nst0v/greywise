import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enabled: true,
  env: {
    NEXT_PUBLIC_SITE_URL: 'https://portal.example.invalid',
    VK_CLIENT_ID: 'synthetic-client' as string | undefined,
    VK_REDIRECT_URI: 'https://portal.example.invalid/api/auth/vk/callback' as string | undefined,
  },
  actor: null as null | { id: number; roles: string[] },
  currentState: '',
  states: new Map<string, string>(),
  ready: vi.fn(),
  set: vi.fn(),
  consume: vi.fn(),
  rate: vi.fn(),
  user: vi.fn(),
  resolve: vi.fn(),
  issue: vi.fn(),
  second: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock('@/lib/env', () => ({ env: mocks.env }));
vi.mock('@/config/features', () => ({ isEnabled: () => mocks.enabled }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => ({ fixture: true }) }));
vi.mock('@/lib/redis', () => ({ getReadyRedis: mocks.ready }));
vi.mock('@/modules/auth/rate-limit', () => ({ checkAuthRateLimit: mocks.rate }));
vi.mock('@/modules/auth/guards', () => ({ requireUser: mocks.user }));
vi.mock('@/modules/auth/providers', async (original) => ({
  providerNext: (await original<typeof import('@/modules/auth/providers')>()).providerNext,
  resolveProviderIdentity: mocks.resolve,
}));
vi.mock('@/modules/auth/sessions', () => ({ issueSession: mocks.issue }));
vi.mock('@/modules/admin-safety/second-factor', () => ({ beginSecondFactor: mocks.second }));

import { GET as callback } from '@/app/api/auth/vk/callback/route';
import { GET as startRoute } from '@/app/api/auth/vk/start/route';
import { AuthError } from '@/modules/auth/errors';
import { finishVkLogin, pkceChallenge, startVkLogin, vkFailure } from '@/modules/auth/vk';

function start(query = '') {
  return startVkLogin(new Request(`${mocks.env.NEXT_PUBLIC_SITE_URL}/api/auth/vk/start${query}`));
}
function callbackRequest(state: string, cookie: string | null = state, extra = '') {
  return new Request(
    `${mocks.env.NEXT_PUBLIC_SITE_URL}/api/auth/vk/callback?code=fixture-code&device_id=fixture-device&state=${state}${extra}`,
    { headers: cookie === null ? {} : { cookie: `vk-state=${cookie}; vk-locale=uk` } },
  );
}
async function challenge(query = '?locale=uk') {
  const response = await start(query);
  const state = new URL(response.headers.get('location') ?? '').searchParams.get('state');
  if (!state) throw new Error('Expected generated OAuth state');
  mocks.currentState = state;
  return { response, state, request: callbackRequest(state) };
}
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
  vi.resetAllMocks();
  mocks.states.clear();
  mocks.enabled = true;
  mocks.env.NEXT_PUBLIC_SITE_URL = 'https://portal.example.invalid';
  mocks.env.VK_CLIENT_ID = 'synthetic-client';
  mocks.env.VK_REDIRECT_URI = 'https://portal.example.invalid/api/auth/vk/callback';
  mocks.actor = { id: 7, roles: ['fan'] };
  mocks.currentState = '';
  mocks.ready.mockResolvedValue({ set: mocks.set, getdel: mocks.consume });
  mocks.set.mockImplementation((key: string, value: string) => {
    mocks.states.set(key, value);
    return 'OK';
  });
  mocks.consume.mockImplementation((key: string) => {
    const value = mocks.states.get(key) ?? null;
    mocks.states.delete(key);
    return value;
  });
  mocks.user.mockImplementation(() => {
    if (!mocks.actor) throw new AuthError('credentials', 401);
    return { user: mocks.actor };
  });
  mocks.resolve.mockResolvedValue({
    id: 7,
    roles: ['fan'],
    onboardingCompletedAt: '2026-01-01T00:00:00Z',
  });
  mocks.issue.mockResolvedValue({
    cookie: 'payload-token=verified; HttpOnly; Secure; SameSite=Lax',
  });
  mocks.second.mockResolvedValue({
    body: { next: '/admin/security' },
    cookie: 'staff-challenge=fixture; HttpOnly; Secure; SameSite=Lax',
  });
  mocks.fetch.mockImplementation(async (url: string) =>
    url.endsWith('/auth')
      ? Response.json({ access_token: 'synthetic-access-token', state: mocks.currentState })
      : Response.json({ user: { user_id: 123 } }),
  );
  vi.stubGlobal('fetch', mocks.fetch);
});

describe('VK OAuth and browser-bound state boundaries', () => {
  it('uses the RFC 7636 S256 verifier vector', () => {
    expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
  it('returns a hidden feature response without contacting VK or Redis', async () => {
    mocks.enabled = false;
    await expect(start()).rejects.toMatchObject({ status: 404 });
    const response = await callback(callbackRequest('a'.repeat(64)));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ ok: false, error: 'forbidden' });
    expect(mocks.ready).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it.each(['VK_CLIENT_ID', 'VK_REDIRECT_URI'] as const)(
    'fails closed when %s is absent',
    async (key) => {
      mocks.env[key] = undefined;
      await expect(start()).rejects.toMatchObject({ status: 503, code: 'unavailable' });
      expect(mocks.set).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
    },
  );
  it('sets short-lived HTTP-only state cookies and sends only a PKCE challenge to the configured provider', async () => {
    const { response, state } = await challenge('?locale=uk&next=https://outside.invalid');
    const destination = new URL(response.headers.get('location') ?? '');
    expect(destination.origin + destination.pathname).toBe('https://id.vk.ru/authorize');
    expect(destination.searchParams.get('redirect_uri')).toBe(mocks.env.VK_REDIRECT_URI);
    expect(destination.searchParams.get('code_challenge_method')).toBe('s256');
    expect(destination.searchParams.has('next')).toBe(false);
    expect(state).toMatch(/^[a-f0-9]{64}$/u);
    const saved = mocks.states.get(`auth:vk:state:${state}`);
    if (!saved) throw new Error('Missing state record');
    const record = JSON.parse(saved) as { verifier: string; locale: string };
    expect(record.locale).toBe('uk');
    expect(record.verifier.length).toBeGreaterThanOrEqual(43);
    expect(destination.searchParams.get('code_challenge')).toBe(pkceChallenge(record.verifier));
    expect(destination.searchParams.has('code_verifier')).toBe(false);
    expect(mocks.set).toHaveBeenCalledWith(`auth:vk:state:${state}`, saved, 'EX', 300);
    expect(response.headers.get('cache-control')).toBe('no-store');
    for (const cookie of response.headers.getSetCookie()) {
      expect(cookie).toMatch(/HttpOnly/iu);
      expect(cookie).toMatch(/Secure/iu);
      expect(cookie).toMatch(/SameSite=Lax/iu);
      expect(cookie).toContain('Path=/api/auth/vk');
    }
  });
  it('defaults an invalid locale and requires authentication before linking a provider', async () => {
    const guest = await challenge('?locale=outside');
    expect(JSON.parse(mocks.states.get(`auth:vk:state:${guest.state}`) ?? '{}')).toMatchObject({
      locale: 'ru',
    });
    mocks.actor = null;
    await expect(start('?link=1')).rejects.toMatchObject({ status: 401 });
    mocks.actor = { id: 7, roles: ['fan'] };
    const linked = await challenge('?locale=uk&link=1');
    expect(JSON.parse(mocks.states.get(`auth:vk:state:${linked.state}`) ?? '{}')).toMatchObject({
      linkUserId: 7,
    });
  });
  it('keeps state uncreated on rate limiting or Redis failure', async () => {
    mocks.rate.mockRejectedValueOnce(new AuthError('rateLimit', 429));
    await expect(start()).rejects.toMatchObject({ status: 429 });
    expect(mocks.set).not.toHaveBeenCalled();
    mocks.ready.mockRejectedValueOnce(new Error('redis password'));
    await expect(start()).rejects.toThrow('redis password');
    expect(mocks.set).not.toHaveBeenCalled();
  });
  it.each([
    '',
    '?code=x&state=bad&device_id=x',
    `?code=x&state=${'a'.repeat(64)}&device_id=${'x'.repeat(257)}`,
  ])('rejects malformed callback input %s before consuming any state', async (query) => {
    await expect(
      finishVkLogin(new Request(`${mocks.env.NEXT_PUBLIC_SITE_URL}/api/auth/vk/callback${query}`)),
    ).rejects.toMatchObject({ status: 400, code: 'validation' });
    expect(mocks.consume).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it.each([null, 'short', 'b'.repeat(64)])(
    'rejects missing or mismatched browser state cookie %s',
    async (cookie) => {
      await expect(finishVkLogin(callbackRequest('a'.repeat(64), cookie))).rejects.toMatchObject({
        status: 403,
        code: 'forbidden',
      });
      expect(mocks.consume).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
    },
  );
  it('expires absent state and rejects replay after one successful callback', async () => {
    await expect(finishVkLogin(callbackRequest('a'.repeat(64)))).rejects.toMatchObject({
      code: 'expired',
    });
    const { request } = await challenge();
    expect((await finishVkLogin(request)).status).toBe(302);
    await expect(finishVkLogin(request)).rejects.toMatchObject({ code: 'expired' });
    expect(mocks.resolve).toHaveBeenCalledTimes(1);
    expect(mocks.issue).toHaveBeenCalledTimes(1);
  });
  it.each(['{', JSON.stringify({ locale: 'uk' })])(
    'consumes corrupt cached state and returns a safe failure %s',
    async (raw) => {
      const { state, request } = await challenge();
      mocks.states.set(`auth:vk:state:${state}`, raw);
      const response = await callback(request);
      expect(response.headers.get('location')).toBe(
        `${mocks.env.NEXT_PUBLIC_SITE_URL}/uk/auth/login?error=unavailable`,
      );
      expect(mocks.states.has(`auth:vk:state:${state}`)).toBe(false);
      expect(mocks.fetch).not.toHaveBeenCalled();
      expect(mocks.issue).not.toHaveBeenCalled();
    },
  );
  it('sanitizes an unavailable Redis dependency through the real start route', async () => {
    mocks.ready.mockRejectedValueOnce(new Error('redis password'));
    const response = await startRoute(
      new Request(`${mocks.env.NEXT_PUBLIC_SITE_URL}/api/auth/vk/start`),
    );
    expect(response.headers.get('location')).toBe(
      `${mocks.env.NEXT_PUBLIC_SITE_URL}/ru/auth/login?error=unavailable`,
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('refuses another account during a browser-bound link callback', async () => {
    const { request } = await challenge('?locale=uk&link=1');
    mocks.actor = { id: 8, roles: ['fan'] };
    await expect(finishVkLogin(request)).rejects.toMatchObject({ status: 403 });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.resolve).not.toHaveBeenCalled();
  });
  it('consumes state before exchanging the code and binds every provider request to the saved verifier', async () => {
    const { request, state } = await challenge();
    const saved = JSON.parse(mocks.states.get(`auth:vk:state:${state}`) ?? '{}') as {
      verifier: string;
    };
    const response = await finishVkLogin(request);
    expect(mocks.states.has(`auth:vk:state:${state}`)).toBe(false);
    expect(response.headers.get('location')).toBe(`${mocks.env.NEXT_PUBLIC_SITE_URL}/uk/`);
    expect(response.headers.get('set-cookie')).toContain('payload-token=verified');
    expect(
      response.headers.getSetCookie().filter((cookie) => /^vk-(?:state|locale)=;/u.test(cookie)),
    ).toHaveLength(2);
    expect(mocks.fetch).toHaveBeenNthCalledWith(
      1,
      'https://id.vk.ru/oauth2/auth',
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      }),
    );
    const authOptions: unknown = mocks.fetch.mock.calls[0]?.[1];
    const body =
      authOptions && typeof authOptions === 'object' ? Reflect.get(authOptions, 'body') : undefined;
    expect(body).toBeInstanceOf(URLSearchParams);
    if (!(body instanceof URLSearchParams)) throw new Error('Missing provider form');
    expect(body.get('code_verifier')).toBe(saved.verifier);
    expect(body.get('state')).toBe(state);
    expect(body.get('device_id')).toBe('fixture-device');
    expect(mocks.resolve).toHaveBeenCalledWith(expect.anything(), {
      provider: 'vk',
      id: '123',
      locale: 'uk',
      linkUserId: undefined,
    });
  });
  it('never issues a new login token when an authenticated account links VK', async () => {
    const { request } = await challenge('?locale=uk&link=1');
    const response = await finishVkLogin(request);
    expect(response.headers.get('location')).toBe(`${mocks.env.NEXT_PUBLIC_SITE_URL}/uk/account`);
    expect(mocks.issue).not.toHaveBeenCalled();
    expect(mocks.second).not.toHaveBeenCalled();
  });
  it('uses onboarding for a new fan and requires second factor for an editorial identity', async () => {
    mocks.resolve.mockResolvedValueOnce({ id: 7, roles: ['fan'], onboardingCompletedAt: null });
    const fresh = await challenge();
    expect((await finishVkLogin(fresh.request)).headers.get('location')).toBe(
      `${mocks.env.NEXT_PUBLIC_SITE_URL}/uk/onboarding`,
    );
    mocks.resolve.mockResolvedValueOnce({
      id: 9,
      roles: ['artist'],
      onboardingCompletedAt: '2026-01-01',
    });
    const staff = await challenge();
    const response = await finishVkLogin(staff.request);
    expect(response.headers.get('location')).toBe(
      `${mocks.env.NEXT_PUBLIC_SITE_URL}/admin/security`,
    );
    expect(response.headers.get('set-cookie')).toContain('staff-challenge=fixture');
    expect(mocks.issue).toHaveBeenCalledTimes(1);
  });
  it('rejects failed provider requests and mismatched returned state without creating a session', async () => {
    const failed = await challenge();
    mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(finishVkLogin(failed.request)).rejects.toMatchObject({
      code: 'credentials',
      status: 401,
    });
    const mismatch = await challenge();
    mocks.fetch.mockResolvedValueOnce(Response.json({ access_token: 'synthetic', state: 'wrong' }));
    await expect(finishVkLogin(mismatch.request)).rejects.toMatchObject({ status: 403 });
    expect(mocks.resolve).not.toHaveBeenCalled();
    expect(mocks.issue).not.toHaveBeenCalled();
  });
  it.each(['malformed-json', 'invalid-token', 'invalid-profile', 'identity-failure'])(
    'returns a safe internal failure redirect for %s',
    async (failure) => {
      const { request } = await challenge();
      if (failure === 'malformed-json')
        mocks.fetch.mockResolvedValueOnce(new Response('{', { status: 200 }));
      if (failure === 'invalid-token')
        mocks.fetch.mockResolvedValueOnce(Response.json({ state: mocks.currentState }));
      if (failure === 'invalid-profile')
        mocks.fetch
          .mockResolvedValueOnce(
            Response.json({ access_token: 'synthetic', state: mocks.currentState }),
          )
          .mockResolvedValueOnce(Response.json({ user: { user_id: -1 } }));
      if (failure === 'identity-failure')
        mocks.resolve.mockRejectedValueOnce(new Error('private provider email'));
      const response = await callback(request);
      const destination = new URL(response.headers.get('location') ?? '');
      expect(destination.origin).toBe(mocks.env.NEXT_PUBLIC_SITE_URL);
      expect(destination.pathname).toBe('/uk/auth/login');
      expect(destination.search).toBe('?error=unavailable');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.getSetCookie()).toHaveLength(2);
      expect(mocks.issue).not.toHaveBeenCalled();
    },
  );
  it('normalizes unsafe locale cookies and ignores an attacker-controlled request origin or redirect query', async () => {
    const response = vkFailure(
      new Error('private exception'),
      new Request('https://outside.invalid/api/auth/vk/callback?next=https://outside.invalid', {
        headers: { cookie: 'vk-locale=outside' },
      }),
    );
    expect(response.headers.get('location')).toBe(
      `${mocks.env.NEXT_PUBLIC_SITE_URL}/ru/auth/login?error=unavailable`,
    );
    const { state } = await challenge();
    const request = new Request(
      `https://outside.invalid/api/auth/vk/callback?code=fixture-code&device_id=fixture-device&state=${state}&next=https://outside.invalid`,
      {
        headers: { cookie: `vk-state=${state}` },
      },
    );
    expect((await finishVkLogin(request)).headers.get('location')).toBe(
      `${mocks.env.NEXT_PUBLIC_SITE_URL}/uk/`,
    );
  });
});
