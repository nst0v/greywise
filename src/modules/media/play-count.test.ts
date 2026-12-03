import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  eval: vi.fn(),
  rate: vi.fn(),
  viewer: vi.fn(),
  authorize: vi.fn(),
  increment: vi.fn(),
  begin: vi.fn(),
  commit: vi.fn(),
  rollback: vi.fn(),
}));
vi.mock('payload', async (original) => ({
  ...(await original<typeof import('payload')>()),
  createLocalReq: vi.fn(async ({ req }: { req: unknown }) => req),
}));
vi.mock('@/lib/redis', () => ({ getReadyRedis: async () => ({ eval: mocks.eval }) }));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/lib/db/counters', () => ({ changeCounter: mocks.increment }));
vi.mock('@/modules/access/viewer', () => ({ getContentViewer: mocks.viewer }));
vi.mock('./authorize', async (original) => ({
  ...(await original<typeof import('./authorize')>()),
  authorizeMedia: mocks.authorize,
}));

import { env } from '@/lib/env';

import { MediaAccessError } from './authorize';
import { recordTrackListening } from './play-count';

function request(phase: 'start' | 'tick', origin = env.NEXT_PUBLIC_SITE_URL) {
  return new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/music/1/play`, {
    method: 'POST',
    headers: { origin: new URL(origin).origin, 'content-type': 'application/json' },
    body: JSON.stringify({ phase, sessionId: '00000000-0000-4000-8000-000000000001' }),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rate.mockResolvedValue({ allowed: true });
  mocks.eval.mockResolvedValue(1);
  mocks.begin.mockResolvedValue('tx-1');
  mocks.viewer.mockResolvedValue({
    user: { id: 8 },
    payload: {
      db: {
        beginTransaction: mocks.begin,
        commitTransaction: mocks.commit,
        rollbackTransaction: mocks.rollback,
      },
    },
  });
  mocks.authorize.mockResolvedValue({});
});
describe('30 second listening endpoint', () => {
  it('starts a server-timed session without incrementing and counts ticks through the transaction event bus', async () => {
    expect((await recordTrackListening(request('start'), '1')).status).toBe(204);
    expect(mocks.increment).not.toHaveBeenCalled();
    expect((await recordTrackListening(request('tick'), '1')).status).toBe(204);
    expect(mocks.increment).toHaveBeenCalledWith(
      expect.objectContaining({ transactionID: 'tx-1' }),
      'tracks',
      1,
      'playCount',
      1,
    );
    expect(mocks.commit).toHaveBeenCalledWith('tx-1');
    expect(mocks.eval.mock.calls[0]?.[0]).toContain('< 30000');
    expect(mocks.eval.mock.calls[0]?.[0]).toContain("'NX', 'PX', 30000");
  });
  it('rejects premature and duplicate ticks before opening a database transaction', async () => {
    mocks.eval.mockResolvedValue(0);
    const response = await recordTrackListening(request('tick'), '1');
    expect(response.status).toBe(429);
    expect(mocks.begin).not.toHaveBeenCalled();
  });
  it('fails closed for unauthorized content, cross-origin writes, invalid input and rate limits', async () => {
    expect(
      (await recordTrackListening(request('start', 'https://other.invalid'), '1')).status,
    ).toBe(403);
    expect((await recordTrackListening(request('start'), 'bad')).status).toBe(404);
    mocks.authorize.mockRejectedValue(new MediaAccessError(403));
    expect((await recordTrackListening(request('tick'), '1')).status).toBe(403);
    expect(mocks.eval).not.toHaveBeenCalled();
    mocks.rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 30 });
    expect((await recordTrackListening(request('tick'), '1')).status).toBe(429);
  });
  it('rolls back a failed counter write and does not report a successful count', async () => {
    mocks.increment.mockRejectedValueOnce(new Error('database unavailable'));
    expect((await recordTrackListening(request('tick'), '1')).status).toBe(503);
    expect(mocks.rollback).toHaveBeenCalledWith('tx-1');
    expect(mocks.commit).not.toHaveBeenCalled();
  });
});
