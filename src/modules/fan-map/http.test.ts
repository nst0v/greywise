import { beforeEach, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { AuthError } from '@/modules/auth/errors';

import { handleFanMapRead, handleFanMapWrite } from './http';
import { getPinPage, saveFanMapPin } from './server';

vi.mock('./server', () => ({ getPinPage: vi.fn(), saveFanMapPin: vi.fn() }));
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
      expect((await handleFanMapRead(lookup('lat=0&lng=0'))).status).toBe(404);
      expect((await handleFanMapRead(lookup('cells=all'))).status).toBe(404);
      expect(getPinPage).not.toHaveBeenCalled();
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
    expect((await handleFanMapWrite(request('x'.repeat(2049)))).status).toBe(413);
    expect(saveFanMapPin).not.toHaveBeenCalled();
  });

  it('allows multibyte descriptions and returns moderation errors without echoing content', async () => {
    const input = {
      pin: { lat: 0, lng: 0, color: 'teal' },
      description: 'а'.repeat(140),
      showAuthor: true,
    };
    vi.mocked(saveFanMapPin).mockRejectedValueOnce(new AuthError('validation', 422));
    const req = request(JSON.stringify(input, null, 4).replaceAll('а', '\\u0430'));
    const response = await handleFanMapWrite(req);
    expect(saveFanMapPin).toHaveBeenCalledWith(req.headers, input);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'validation' });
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

function lookup(query: string) {
  return new Request(`${origin}/api/fans/pins?${query}`);
}

describe('pin page read boundary', () => {
  it.each([
    ['lat=-45.5&lng=180', { lat: -45.5, lng: 180, page: 1 }],
    ['lat=0&lng=-1.0&page=3', { lat: 0, lng: -1, page: 3 }],
    ['cells=all&page=2', { cells: 'all', page: 2 }],
    [
      'cells=0%2C1',
      {
        cells: [
          { lat: -90, lng: -180 },
          { lat: -90, lng: -179.5 },
        ],
        page: 1,
      },
    ],
  ] as const)(
    'loads only the requested selection and page without shared caching (%s)',
    async (params, parsed) => {
      const page = { items: [], hasMore: false };
      vi.mocked(getPinPage).mockResolvedValueOnce(page);
      const req = lookup(params);
      const response = await handleFanMapRead(req);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(page);
      expect(getPinPage).toHaveBeenCalledWith(req.headers, parsed);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.get('vary')).toBe('Cookie, Authorization');
      expect(checkWriteRateLimit).not.toHaveBeenCalled();
    },
  );

  it.each([
    'lat=0',
    'lat=&lng=0',
    'lat=50.45&lng=30.5',
    'lat=-90.5&lng=0',
    'lat=0&lng=181',
    'lat=0&lng=0&lat=1',
    'lat=0&lng=0&page=0',
    'lat=0&lng=0&page=2.5',
    'lat=0&lng=0&page=999999999',
    'lat=0&lng=0&userId=1',
    'cells=',
    'cells=-1',
    'cells=00',
    'cells=260281',
    'cells=0,',
    'cells=1.5',
    'cells=all,0',
    'cells=all&cells=0',
    'cells=0&lat=0&lng=0',
    'cells=all&page=0',
    'cells=all&userId=1',
  ])('rejects ambiguous or invalid requests (%s)', async (query) => {
    expect((await handleFanMapRead(lookup(query))).status).toBe(400);
    expect(getPinPage).not.toHaveBeenCalled();
  });
});
