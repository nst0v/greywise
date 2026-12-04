import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ ready: vi.fn(), set: vi.fn() }));
vi.mock('@/lib/redis', () => ({ getReadyRedis: mocks.ready }));

import { recordForumView } from './views';

import type { Payload, PayloadRequest } from 'payload';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.ready.mockResolvedValue({ set: mocks.set });
});

describe('optional forum view counter', () => {
  it.each(['connection', 'command'])(
    'keeps reading available after a Redis %s failure',
    async (failure) => {
      if (failure === 'connection') mocks.ready.mockRejectedValueOnce(new Error('offline'));
      else mocks.set.mockRejectedValueOnce(new Error('offline'));
      const begin = vi.fn();
      const payload = { db: { beginTransaction: begin } } as unknown as Payload;
      const req = { headers: new Headers(), user: { id: 8 } } as PayloadRequest;
      await expect(recordForumView(payload, req, 1)).resolves.toBeUndefined();
      expect(begin).not.toHaveBeenCalled();
    },
  );
});
