import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ enabled: vi.fn(), rate: vi.fn(), error: vi.fn() }));
const services = vi.hoisted(() => ({
  acknowledgeBadge: vi.fn(),
  pinBadges: vi.fn(),
  recordDailyVisit: vi.fn(),
  saveLeaderboardPrivacy: vi.fn(),
  getAdminLeaderboard: vi.fn(),
  getBadgeAdminOptions: vi.fn(),
  manualBadgeAward: vi.fn(),
  getBadgeCatalog: vi.fn(),
  getBadgeState: vi.fn(),
  getFanHubCounters: vi.fn(),
  getLeaderboard: vi.fn(),
  importTicketCodes: vi.fn(),
  verifyTicketCode: vi.fn(),
  listContests: vi.fn(),
  voteContest: vi.fn(),
  listFanCities: vi.fn(),
  cityUpcomingEvents: vi.fn(),
  runFanInteraction: vi.fn(),
  runMultipart: vi.fn(),
  runFanRead: vi.fn(),
  deleteFanUpload: vi.fn(),
  moderateFanUpload: vi.fn(),
  submitFanUpload: vi.fn(),
}));
vi.mock('@/config/features', async (original) => ({
  ...(await original<typeof import('@/config/features')>()),
  isEnabled: mocks.enabled,
}));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/lib/logger', async (original) => ({
  ...(await original<typeof import('@/lib/logger')>()),
  logger: { error: mocks.error },
}));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: vi.fn(() => {
    throw new Error('Route wrappers must delegate database work');
  }),
}));
vi.mock('@/modules/badges/actions', () => services);
vi.mock('@/modules/badges/admin', () => services);
vi.mock('@/modules/badges/read', () => services);
vi.mock('@/modules/badges/tickets', () => services);
vi.mock('@/modules/fan-creations/contests', () => services);
vi.mock('@/modules/fan-creations/map', () => services);
vi.mock('@/modules/fan-uploads/multipart', () => services);
vi.mock('@/modules/fan-uploads/read', () => services);
vi.mock('@/modules/fan-uploads/service', () => services);
vi.mock('@/modules/fan-uploads/interactions', () => ({
  ...services,
  fanInteractionNames: ['react', 'favorite', 'report', 'discuss', 'view'],
}));
vi.mock('@/modules/auth/http', async (original) => {
  const actual = await original<typeof import('@/modules/auth/http')>();
  return { assertSameOrigin: actual.assertSameOrigin, readAuthJson: actual.readAuthJson };
});

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';
import { handleBadgeGet, handleBadgePost } from '@/modules/badges/http';
import { fanError, handleFanGet, handleFanPost } from '@/modules/fan-uploads/http';

const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
function request(path = 'action', body = '{}', suppliedOrigin: string | null = origin) {
  return new Request(`${origin}/api/test/${path}`, {
    method: 'POST',
    headers: {
      ...(suppliedOrigin ? { origin: suppliedOrigin } : {}),
      'content-type': 'application/json',
    },
    body,
  });
}
function get(query = '') {
  return new Request(`${origin}/api/test${query}`);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.enabled.mockReturnValue(true);
  mocks.rate.mockResolvedValue({ allowed: true });
  for (const [name, service] of Object.entries(services))
    service.mockReset().mockResolvedValue({ handler: name });
});
const expectedNoStore = (response: Response) => {
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(response.headers.get('vary')).toBe('Cookie, Authorization');
};

describe('badge API trust boundaries', () => {
  it.each([
    ['admin-options', 'getBadgeAdminOptions'],
    ['state', 'getBadgeState'],
    ['catalog', 'getBadgeCatalog'],
    ['counters', 'getFanHubCounters'],
    ['admin-leaderboard', 'getAdminLeaderboard'],
    ['leaderboard', 'getLeaderboard'],
  ] as const)(
    'dispatches %s through its domain service with private response caching',
    async (action, service) => {
      const response = await handleBadgeGet(get('?locale=uk'), action);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ handler: service });
      expectedNoStore(response);
      expect(services[service]).toHaveBeenCalledOnce();
    },
  );
  it('passes current headers and requested locale to authenticated badge reads and bounds leaderboard periods', async () => {
    const req = get('?locale=uk');
    await handleBadgeGet(req, 'state');
    expect(services.getBadgeState).toHaveBeenCalledWith(req.headers, 'uk');
    await handleBadgeGet(get('?period=allTime'), 'leaderboard');
    expect(services.getLeaderboard).toHaveBeenLastCalledWith('ru', 'allTime');
    await handleBadgeGet(get('?period=forged'), 'leaderboard');
    expect(services.getLeaderboard).toHaveBeenLastCalledWith('ru', 'weekly');
    await handleBadgeGet(get(), 'admin-leaderboard');
    expect(services.getAdminLeaderboard).toHaveBeenLastCalledWith(expect.any(Headers), {
      period: 'weekly',
    });
  });
  it.each([
    ['ack', 'acknowledgeBadge'],
    ['pins', 'pinBadges'],
    ['privacy', 'saveLeaderboardPrivacy'],
    ['visit', 'recordDailyVisit'],
    ['ticket', 'verifyTicketCode'],
    ['ticket-import', 'importTicketCodes'],
    ['manual', 'manualBadgeAward'],
  ] as const)(
    'routes %s writes with request identity and untrusted input for domain validation',
    async (action, service) => {
      const req = request(action, '{"id":8}');
      const response = await handleBadgePost(req, action);
      expect(response.status).toBe(200);
      expectedNoStore(response);
      expect(services[service]).toHaveBeenCalledWith(req.headers, { id: 8 });
    },
  );
  it.each([null, 'https://foreign.invalid', 'null'])(
    'rejects missing/hostile Origin %s before invoking a write service',
    async (suppliedOrigin) => {
      const response = await handleBadgePost(request('ack', '{}', suppliedOrigin), 'ack');
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: 'forbidden' });
      expect(mocks.rate).not.toHaveBeenCalled();
      expect(services.acknowledgeBadge).not.toHaveBeenCalled();
    },
  );
  it('enforces feature ceilings, known actions and genuine locale input', async () => {
    expect((await handleBadgeGet(get('?locale=ua'), 'state')).status).toBe(400);
    expect((await handleBadgeGet(get(), 'unknown')).status).toBe(404);
    expect((await handleBadgePost(request(), 'unknown')).status).toBe(404);
    mocks.enabled.mockReturnValue(false);
    expect((await handleBadgeGet(get(), 'catalog')).status).toBe(404);
    expect((await handleBadgePost(request(), 'ack')).status).toBe(404);
  });
  it('bounds native JSON streams and retains the larger ticket-import limit', async () => {
    expect((await handleBadgePost(request('ack', '{'), 'ack')).status).toBe(400);
    expect((await handleBadgePost(request('ack', 'x'.repeat(16_385)), 'ack')).status).toBe(413);
    expect(
      (
        await handleBadgePost(
          request('ticket-import', JSON.stringify({ codes: 'x'.repeat(20_000) })),
          'ticket-import',
        )
      ).status,
    ).toBe(200);
    expect(
      (await handleBadgePost(request('ticket-import', 'x'.repeat(1_048_577)), 'ticket-import'))
        .status,
    ).toBe(413);
    expect(services.acknowledgeBadge).not.toHaveBeenCalled();
    expect(services.importTicketCodes).toHaveBeenCalledOnce();
  });
  it('does not execute writes when Redis fails or the write budget is exhausted', async () => {
    mocks.rate.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 23 });
    const limited = await handleBadgePost(request(), 'ack');
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('23');
    mocks.rate.mockRejectedValueOnce(new Error('private redis configuration'));
    const failed = await handleBadgePost(request(), 'ack');
    expect(failed.status).toBe(503);
    expect(JSON.stringify(await failed.json())).not.toContain('private');
    expect(services.acknowledgeBadge).not.toHaveBeenCalled();
  });
  it.each([
    new AuthError('credentials', 401),
    new AuthError('forbidden', 403),
    { status: 404 },
    { status: 400 },
    new Error('private provider details'),
  ])(
    'preserves service authorization/status errors without disclosing internals',
    async (error) => {
      services.getBadgeState.mockRejectedValueOnce(error);
      const response = await handleBadgeGet(get(), 'state');
      expect(response.status).toBe('status' in error ? error.status : 503);
      expectedNoStore(response);
      expect(JSON.stringify(await response.json())).not.toContain('private');
    },
  );
});

describe('fan upload API trust boundaries', () => {
  it.each([
    ['map', 'listFanCities'],
    ['contests', 'listContests'],
    ['cityEvents', 'cityUpcomingEvents'],
    ['detail', 'runFanRead'],
  ] as const)(
    'dispatches %s using validated public request parameters',
    async (action, service) => {
      const response = await handleFanGet(get('?locale=uk&city=kyiv&page=2'), action);
      expect(response.status).toBe(200);
      expectedNoStore(response);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(services[service]).toHaveBeenCalledOnce();
      if (action === 'map')
        expect(services.listFanCities).toHaveBeenCalledWith('uk', expect.any(Headers));
      if (action === 'contests')
        expect(services.listContests).toHaveBeenCalledWith('uk', expect.any(Headers), 2);
      if (action === 'cityEvents')
        expect(services.cityUpcomingEvents).toHaveBeenCalledWith('kyiv', 'uk');
    },
  );
  it('uses explicit defaults and rejects unsupported locale/page/city sizes', async () => {
    await handleFanGet(get(), 'cityEvents');
    expect(services.cityUpcomingEvents).toHaveBeenCalledWith('', 'ru');
    for (const query of ['?locale=ua', '?page=0', `?city=${'x'.repeat(121)}`])
      expect((await handleFanGet(get(query), 'map')).status).toBe(400);
    mocks.enabled.mockReturnValue(false);
    expect((await handleFanGet(get(), 'map')).status).toBe(404);
  });
  it.each([
    ['initiate', 'runMultipart'],
    ['part', 'runMultipart'],
    ['resume', 'runMultipart'],
    ['complete', 'runMultipart'],
    ['submit', 'submitFanUpload'],
    ['delete', 'deleteFanUpload'],
    ['moderate', 'moderateFanUpload'],
    ['vote', 'voteContest'],
    ['react', 'runFanInteraction'],
    ['favorite', 'runFanInteraction'],
    ['report', 'runFanInteraction'],
    ['discuss', 'runFanInteraction'],
    ['view', 'runFanInteraction'],
  ] as const)(
    'routes %s through the existing authorization/validation service',
    async (action, service) => {
      const req = request(action, '{"id":8}');
      const response = await handleFanPost(req, action);
      expect(response.status).toBe(200);
      expectedNoStore(response);
      if (service === 'runMultipart' || service === 'runFanInteraction')
        expect(services[service]).toHaveBeenCalledWith(action, { id: 8 }, req.headers);
      else expect(services[service]).toHaveBeenCalledWith({ id: 8 }, req.headers);
    },
  );
  it.each([null, 'https://foreign.invalid'])(
    'rejects an untrusted fan write Origin %s before any service',
    async (suppliedOrigin) => {
      expect((await handleFanPost(request('submit', '{}', suppliedOrigin), 'submit')).status).toBe(
        403,
      );
      expect(mocks.rate).not.toHaveBeenCalled();
      expect(services.submitFanUpload).not.toHaveBeenCalled();
    },
  );
  it('fails closed on feature/rate/body failures and rejects unsupported operations', async () => {
    mocks.rate.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 13 });
    const limited = await handleFanPost(request(), 'submit');
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('13');
    expect((await handleFanPost(request('submit', '{'), 'submit')).status).toBe(400);
    expect((await handleFanPost(request('submit', 'x'.repeat(16_385)), 'submit')).status).toBe(413);
    expect((await handleFanPost(request(), 'unknown')).status).toBe(404);
    mocks.enabled.mockReturnValue(false);
    expect((await handleFanPost(request(), 'submit')).status).toBe(404);
    expect(services.submitFanUpload).not.toHaveBeenCalled();
  });
  it.each([
    new AuthError('credentials', 401),
    new AuthError('forbidden', 403),
    { status: 404 },
    { status: 400 },
    null,
    new Error('private storage credentials'),
  ])('projects known failures and hides dependency details', async (error) => {
    const response = fanError(error);
    expect(response.status).toBe(error && 'status' in error ? error.status : 503);
    expectedNoStore(response);
    expect(JSON.stringify(await response.json())).not.toContain('private');
  });
  it('propagates domain denials and unexpected read failures through the guarded response mapper', async () => {
    services.runFanRead.mockRejectedValueOnce(new AuthError('forbidden', 403));
    expect((await handleFanGet(get(), 'mine')).status).toBe(403);
    services.listFanCities.mockRejectedValueOnce(new Error('private data'));
    expect((await handleFanGet(get(), 'map')).status).toBe(503);
    services.submitFanUpload.mockRejectedValueOnce(new AuthError('validation', 400));
    expect((await handleFanPost(request(), 'submit')).status).toBe(400);
    services.submitFanUpload.mockResolvedValueOnce(undefined);
    expect((await handleFanPost(request(), 'submit')).status).toBe(404);
  });
});
