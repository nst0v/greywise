import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  actor: null as null | { id: number; roles: string[] },
  rate: vi.fn(),
  requireUser: vi.fn(),
  find: vi.fn(),
  storage: vi.fn(),
  settings: vi.fn(),
  nickname: vi.fn(),
  safety: vi.fn(),
  accept: vi.fn(),
  preference: vi.fn(),
  onboard: vi.fn(),
  profile: vi.fn(),
  disconnect: vi.fn(),
  deletion: vi.fn(),
  export: vi.fn(),
  avatar: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('@/lib/payload', () => ({ getPayloadClient: () => ({ findByID: mocks.find }) }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/lib/s3', () => ({ getStorage: () => ({ send: mocks.storage }) }));
vi.mock('@/modules/auth/guards', async () => ({
  AuthError: (await import('@/modules/auth/errors')).AuthError,
  requireUser: mocks.requireUser,
}));
vi.mock('@/modules/auth/sessions', () => ({
  expiredSessionCookie: () => 'payload-token=; Max-Age=0; HttpOnly; SameSite=Lax',
  logoutOtherSessions: mocks.logout,
}));
vi.mock('@/modules/account/profile', () => ({
  getAccountSettings: mocks.settings,
  checkNickname: mocks.nickname,
}));
vi.mock('@/modules/account/safety', () => ({
  safetyState: mocks.safety,
  acceptRules: mocks.accept,
  setSafetyPreference: mocks.preference,
}));
vi.mock('@/modules/account/service', async (original) => ({
  AccountError: (await original<typeof import('@/modules/account/service')>()).AccountError,
  finishOnboarding: mocks.onboard,
  updateProfile: mocks.profile,
  disconnectProvider: mocks.disconnect,
  requestDeletion: mocks.deletion,
  requestExport: mocks.export,
  saveAvatar: mocks.avatar,
}));

import { env } from '@/lib/env';
import { signExportLink } from '@/modules/account/export-token';
import { handleAccountGet, handleAccountPost } from '@/modules/account/http';
import { AccountError } from '@/modules/account/service';
import { AuthError } from '@/modules/auth/errors';

const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
const headers = { origin, 'content-type': 'application/json' };
const post = (body: string | Record<string, unknown> = {}, extra: Record<string, string> = {}) =>
  new Request(`${origin}/api/account/profile`, {
    method: 'POST',
    headers: { ...headers, ...extra },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const get = (query = '') => new Request(`${origin}/api/account/settings${query}`);
const effects = () => [
  mocks.accept,
  mocks.preference,
  mocks.onboard,
  mocks.profile,
  mocks.disconnect,
  mocks.deletion,
  mocks.export,
  mocks.avatar,
  mocks.logout,
];
async function expectResponse(response: Response, status: number, body: unknown) {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual(body);
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.actor = { id: 7, roles: ['fan'] };
  mocks.rate.mockResolvedValue({ allowed: true });
  const authenticated = () => {
    if (!mocks.actor) throw new AuthError('credentials', 401);
    return { payload: { findByID: mocks.find }, user: mocks.actor, req: {} };
  };
  mocks.requireUser.mockImplementation(authenticated);
  mocks.settings.mockImplementation(() => ({ user: authenticated().user }));
  mocks.safety.mockImplementation(() => ({ user: authenticated().user.id, blocked: [] }));
  mocks.nickname.mockResolvedValue({ available: true });
  for (const effect of effects())
    effect.mockImplementation(() => {
      authenticated();
      return { ok: true };
    });
  mocks.logout.mockResolvedValue({ cookie: 'payload-token=rotated; HttpOnly; SameSite=Lax' });
  mocks.find.mockResolvedValue({ anonymizedAt: null, deletedAt: null });
  mocks.storage.mockResolvedValue({
    Body: {
      transformToWebStream: () =>
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array([80, 75, 3, 4]));
            controller.close();
          },
        }),
    },
  });
});

describe('account HTTP trust boundaries', () => {
  it.each(['settings', 'sessions', 'safety'])(
    'rejects a guest %s read and returns no private fields',
    async (action) => {
      mocks.actor = null;
      await expectResponse(await handleAccountGet(get(), action), 401, {
        ok: false,
        error: 'credentials',
      });
    },
  );
  it.each(['settings', 'sessions', 'safety'])(
    'keeps authenticated %s responses private',
    async (action) => {
      const response = await handleAccountGet(get(), action);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(await response.json()).toMatchObject(
        action === 'safety' ? { user: 7 } : { user: { id: 7 } },
      );
    },
  );
  it('rate-limits nickname enumeration and bounds the query before a lookup', async () => {
    mocks.rate.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 12 });
    const denied = await handleAccountGet(get('?value=fan'), 'nickname');
    await expectResponse(denied, 429, { ok: false, error: 'rateLimit' });
    expect(denied.headers.get('retry-after')).toBe('12');
    expect(mocks.nickname).not.toHaveBeenCalled();
    expect((await handleAccountGet(get(`?value=${'a'.repeat(65)}`), 'nickname')).status).toBe(503);
    expect(mocks.nickname).not.toHaveBeenCalled();
    await expectResponse(await handleAccountGet(get('?value=quiet_fan'), 'nickname'), 200, {
      ok: true,
      available: true,
    });
    expect(mocks.nickname).toHaveBeenCalledWith('quiet_fan', expect.any(Headers));
    expect((await handleAccountGet(get(), 'nickname')).status).toBe(503);
  });
  it('returns a private 404 for an unknown account read and hides dependency details', async () => {
    await expectResponse(await handleAccountGet(get(), 'missing'), 404, {
      ok: false,
      error: 'not_found',
    });
    mocks.settings.mockRejectedValueOnce(new Error('private database credentials'));
    await expectResponse(await handleAccountGet(get(), 'settings'), 503, {
      ok: false,
      error: 'unavailable',
    });
  });
  it.each([undefined, 'https://foreign.invalid'])(
    'rejects %s Origin before reading or mutating the account',
    async (value) => {
      const request = new Request(`${origin}/api/account/delete`, {
        method: 'POST',
        headers: value ? { origin: value } : {},
        body: '{}',
      });
      await expectResponse(await handleAccountPost(request, 'delete'), 403, {
        ok: false,
        error: 'forbidden',
      });
      expect(mocks.rate).not.toHaveBeenCalled();
      for (const effect of effects()) expect(effect).not.toHaveBeenCalled();
    },
  );
  it('rejects exhausted and unavailable write limits without a side effect', async () => {
    mocks.rate.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 9 });
    const denied = await handleAccountPost(post(), 'profile');
    expect(denied.headers.get('retry-after')).toBe('9');
    await expectResponse(denied, 429, { ok: false, error: 'rateLimit' });
    mocks.rate.mockRejectedValueOnce(new Error('redis password'));
    await expectResponse(await handleAccountPost(post(), 'profile'), 503, {
      ok: false,
      error: 'unavailable',
    });
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it('bounds declared and streamed JSON bodies and rejects malformed JSON', async () => {
    await expectResponse(
      await handleAccountPost(post({}, { 'content-length': '16385' }), 'profile'),
      413,
      { ok: false, error: 'invalid_input' },
    );
    await expectResponse(await handleAccountPost(post(`"${'x'.repeat(16385)}"`), 'profile'), 413, {
      ok: false,
      error: 'invalid_input',
    });
    await expectResponse(await handleAccountPost(post('{'), 'profile'), 400, {
      ok: false,
      error: 'invalid_input',
    });
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it.each(['delete', 'export', 'logout-others'])(
    'rejects mass-assigned fields on %s',
    async (action) => {
      await expectResponse(
        await handleAccountPost(post({ userId: 99, roles: ['admin'] }), action),
        400,
        { ok: false, error: 'invalid_input' },
      );
      for (const effect of effects()) expect(effect).not.toHaveBeenCalled();
    },
  );
  it.each(['accept-rules', 'block', 'mute-thread', 'onboarding', 'profile', 'disconnect'])(
    'maps an authorized %s result without caching personal data',
    async (action) => {
      await expectResponse(await handleAccountPost(post({ locale: 'uk' }), action), 200, {
        ok: true,
      });
    },
  );
  it.each(['delete', 'export', 'logout-others', 'avatar'])(
    'rejects a guest %s write',
    async (action) => {
      mocks.actor = null;
      await expectResponse(await handleAccountPost(post(), action), 401, {
        ok: false,
        error: 'credentials',
      });
    },
  );
  it('expires the browser session after deletion, accepts asynchronous export, and rotates other sessions', async () => {
    const deleted = await handleAccountPost(post(), 'delete');
    await expectResponse(deleted, 200, { ok: true });
    expect(deleted.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(deleted.headers.get('set-cookie')).toContain('HttpOnly');
    await expectResponse(await handleAccountPost(post({ locale: 'uk' }), 'export'), 202, {
      ok: true,
    });
    const rotated = await handleAccountPost(post(), 'logout-others');
    await expectResponse(rotated, 200, { ok: true });
    expect(rotated.headers.get('set-cookie')).toContain('payload-token=rotated');
  });
  it('returns domain errors and closes on unexpected service failure without exposing the exception', async () => {
    mocks.profile.mockRejectedValueOnce(new AccountError('invalid_input', 422));
    await expectResponse(await handleAccountPost(post(), 'profile'), 422, {
      ok: false,
      error: 'invalid_input',
    });
    mocks.profile.mockRejectedValueOnce(new Error('private account email'));
    await expectResponse(await handleAccountPost(post(), 'profile'), 503, {
      ok: false,
      error: 'unavailable',
    });
    await expectResponse(await handleAccountPost(post(), 'missing'), 404, {
      ok: false,
      error: 'not_found',
    });
  });
  it('authenticates avatar reads, bounds upload ingress and rejects a missing file', async () => {
    const declared = post({}, { 'content-length': String(2 * 1024 * 1024 + 65537) });
    await expectResponse(await handleAccountPost(declared, 'avatar'), 413, {
      ok: false,
      error: 'invalid_avatar',
    });
    expect(mocks.requireUser).not.toHaveBeenCalled();
    const large = new Request(`${origin}/api/account/avatar`, {
      method: 'POST',
      headers: { origin },
      body: new Uint8Array(2 * 1024 * 1024 + 65537),
    });
    await expectResponse(await handleAccountPost(large, 'avatar'), 413, {
      ok: false,
      error: 'invalid_input',
    });
    const form = new FormData();
    form.set('file', 'not a file');
    await expectResponse(
      await handleAccountPost(
        new Request(`${origin}/api/account/avatar`, {
          method: 'POST',
          headers: { origin },
          body: form,
        }),
        'avatar',
      ),
      400,
      { ok: false, error: 'invalid_avatar' },
    );
    expect(mocks.avatar).not.toHaveBeenCalled();
  });
  it('passes only allowed crop fields from multipart avatar input', async () => {
    const form = new FormData();
    form.set(
      'file',
      new File([new Uint8Array([137, 80, 78, 71])], 'avatar.png', { type: 'image/png' }),
    );
    form.set('cropX', '0');
    form.set('cropY', '2');
    form.set('cropSize', '20');
    form.set('roles', 'admin');
    await expectResponse(
      await handleAccountPost(
        new Request(`${origin}/api/account/avatar`, {
          method: 'POST',
          headers: { origin },
          body: form,
        }),
        'avatar',
      ),
      200,
      { ok: true },
    );
    expect(mocks.avatar).toHaveBeenCalledWith(expect.any(Headers), expect.any(File), {
      cropX: '0',
      cropY: '2',
      cropSize: '20',
    });
  });
});

describe('signed private account export HTTP delivery', () => {
  const url = (token: string) => get(`?token=${encodeURIComponent(token)}`);
  const key = 'exports/7/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.zip';
  it.each(['', 'forged.token'])(
    'rejects invalid capabilities before touching the database or storage',
    async (token) => {
      await expectResponse(await handleAccountGet(url(token), 'export-download'), 403, {
        ok: false,
        error: 'expired',
      });
      expect(mocks.find).not.toHaveBeenCalled();
      expect(mocks.storage).not.toHaveBeenCalled();
    },
  );
  it('rejects a capability exactly at expiry and immediately after account anonymization', async () => {
    const expired = signExportLink(key, 7, env.PAYLOAD_SECRET, Date.now() - 86400000);
    expect((await handleAccountGet(url(expired), 'export-download')).status).toBe(403);
    mocks.find.mockResolvedValueOnce({ anonymizedAt: new Date().toISOString() });
    const token = signExportLink(key, 7, env.PAYLOAD_SECRET);
    expect((await handleAccountGet(url(token), 'export-download')).status).toBe(403);
    expect(mocks.storage).not.toHaveBeenCalled();
  });
  it('streams only the signed private object as an attachment, without a public redirect', async () => {
    const token = signExportLink(key, 7, env.PAYLOAD_SECRET);
    const response = await handleAccountGet(url(token), 'export-download');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/zip');
    expect(response.headers.get('content-disposition')).toContain('attachment;');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('location')).toBeNull();
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([80, 75, 3, 4]));
    const command: unknown = mocks.storage.mock.calls[0]?.[0];
    expect(command && typeof command === 'object' && Reflect.get(command, 'input')).toEqual({
      Bucket: env.S3_BUCKET_PRIVATE,
      Key: key,
    });
    expect(mocks.find).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }));
  });
  it('returns a private missing response for absent storage content and sanitizes provider failure', async () => {
    const token = signExportLink(key, 7, env.PAYLOAD_SECRET);
    mocks.storage.mockResolvedValueOnce({});
    await expectResponse(await handleAccountGet(url(token), 'export-download'), 404, {
      ok: false,
      error: 'not_found',
    });
    mocks.storage.mockRejectedValueOnce(new Error('private signed storage URL'));
    await expectResponse(await handleAccountGet(url(token), 'export-download'), 503, {
      ok: false,
      error: 'unavailable',
    });
  });
});
