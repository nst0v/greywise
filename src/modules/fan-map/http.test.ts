import { beforeEach, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';

import { handleFanMapWrite } from './http';
import { saveFanMapPin } from './server';

vi.mock('./server', () => ({ saveFanMapPin: vi.fn() }));
vi.mock('@/lib/logger', async (original) => ({
  ...(await original<typeof import('@/lib/logger')>()),
  logger: { error: vi.fn() },
}));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: vi.fn() }));

const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
function request(body = '{"pin":null}', from: string | null = origin) {
  return new Request(`${origin}/api/fans/pins`, {
    method: 'POST',
    headers: from ? { origin: from } : {},
    body,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(checkWriteRateLimit).mockResolvedValue({ allowed: true });
});

describe('fan map write boundary', () => {
  it('hides the endpoint when the club is disabled', async () => {
    Reflect.set(features, 'fans', false);
    try {
      expect((await handleFanMapWrite(request())).status).toBe(404);
      expect(saveFanMapPin).not.toHaveBeenCalled();
    } finally {
      Reflect.set(features, 'fans', true);
    }
  });

  it.each([null, 'https://other.invalid'])('requires the portal origin (%s)', async (from) => {
    expect((await handleFanMapWrite(request(undefined, from))).status).toBe(403);
    expect(checkWriteRateLimit).not.toHaveBeenCalled();
    expect(saveFanMapPin).not.toHaveBeenCalled();
  });

  it('rejects broken and oversized bodies', async () => {
    expect((await handleFanMapWrite(request('{'))).status).toBe(400);
    expect((await handleFanMapWrite(request('x'.repeat(513)))).status).toBe(413);
    expect(saveFanMapPin).not.toHaveBeenCalled();
  });

  it('returns a retry delay before parsing or writing', async () => {
    vi.mocked(checkWriteRateLimit).mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 42 });
    const response = await handleFanMapWrite(request('{'));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('42');
    expect(saveFanMapPin).not.toHaveBeenCalled();
  });

  it('returns only private responses and redacts service failures', async () => {
    const state = { signedIn: true, own: null, pins: [] };
    vi.mocked(saveFanMapPin)
      .mockResolvedValueOnce(state)
      .mockRejectedValueOnce(new AuthError('credentials', 401))
      .mockRejectedValueOnce(new Error('private data'));
    const req = request();
    const response = await handleFanMapWrite(req);
    expect(saveFanMapPin).toHaveBeenCalledWith(req.headers, { pin: null });
    expect(await response.json()).toEqual(state);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('vary')).toBe('Cookie, Authorization');
    expect((await handleFanMapWrite(request())).status).toBe(401);
    const failed = await handleFanMapWrite(request());
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({ error: 'unavailable' });
  });
});
