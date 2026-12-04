import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  ready: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  count: vi.fn(),
  payload: vi.fn(),
}));
vi.mock('@/lib/redis', () => ({ getReadyRedis: mocks.ready }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: mocks.payload }));
vi.mock('@/lib/env', () => ({ env: { DATABASE_URI: 'postgres://unit.invalid/fixture' } }));

import { getHomeCounts, homeStatsCacheKey } from './stats';

const published = { _status: { equals: 'published' } };
const counts = { users: 12, tracks: 3, posts: 4 };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.ready.mockResolvedValue({ get: mocks.get, set: mocks.set });
  mocks.get.mockResolvedValue(null);
  mocks.set.mockResolvedValue('OK');
  mocks.payload.mockResolvedValue({ count: mocks.count });
  mocks.count.mockImplementation(async ({ collection }: { collection: string }) => ({
    totalDocs: Reflect.get(counts, collection),
  }));
});

describe('public homepage aggregate cache', () => {
  it('serves validated integers from Redis without initializing Payload', async () => {
    mocks.get.mockResolvedValueOnce(JSON.stringify(counts));
    expect(await getHomeCounts(published)).toEqual(counts);
    expect(mocks.payload).not.toHaveBeenCalled();
    expect(mocks.count).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
    expect(homeStatsCacheKey).not.toContain('postgres:');
  });
  it('keeps the existing count access and publication filters on a miss, then caches for 60 seconds', async () => {
    expect(await getHomeCounts(published)).toEqual(counts);
    expect(mocks.count.mock.calls.map((call) => call[0])).toEqual([
      {
        collection: 'users',
        overrideAccess: true,
        where: {
          and: [
            { deletedAt: { exists: false } },
            { bannedAt: { exists: false } },
            { anonymizedAt: { exists: false } },
          ],
        },
      },
      { collection: 'tracks', overrideAccess: false, where: published },
      { collection: 'posts', overrideAccess: false, where: published },
    ]);
    expect(mocks.set).toHaveBeenCalledWith(homeStatsCacheKey, JSON.stringify(counts), 'EX', 60);
  });
  it.each([
    'invalid JSON',
    JSON.stringify({ ...counts, users: -1 }),
    JSON.stringify({ ...counts, tracks: 1.5 }),
    JSON.stringify({ ...counts, posts: '4' }),
    JSON.stringify({ ...counts, users: 9007199254740992 }),
    JSON.stringify({ ...counts, email: 'private' }),
    'x'.repeat(257),
  ])('recounts a malformed or unexpected cache value', async (cached) => {
    mocks.get.mockResolvedValueOnce(cached);
    expect(await getHomeCounts(published)).toEqual(counts);
    expect(mocks.count).toHaveBeenCalledTimes(3);
    expect(mocks.set).toHaveBeenCalledWith(homeStatsCacheKey, JSON.stringify(counts), 'EX', 60);
  });
  it.each(['connect', 'get', 'set'])(
    'preserves public reads when Redis %s fails',
    async (operation) => {
      const error = new Error('unavailable');
      if (operation === 'connect') mocks.ready.mockRejectedValueOnce(error);
      if (operation === 'get') mocks.get.mockRejectedValueOnce(error);
      if (operation === 'set') mocks.set.mockRejectedValueOnce(error);
      expect(await getHomeCounts(published)).toEqual(counts);
      expect(mocks.count).toHaveBeenCalledTimes(3);
      if (operation === 'connect' || operation === 'get') expect(mocks.set).not.toHaveBeenCalled();
    },
  );
  it('does not replace a database failure with invented zero counts', async () => {
    mocks.count.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(getHomeCounts(published)).rejects.toThrow('database unavailable');
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
