import { describe, expect, it, vi } from 'vitest';

const check = vi.hoisted(() => vi.fn());
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: check }));

import { protectServerAction } from '../../src/modules/security/server-action';

describe('admin server actions', () => {
  it('runs an allowed action', async () => {
    check.mockResolvedValue({ allowed: true });
    await expect(protectServerAction(new Headers(), async () => 'result')).resolves.toBe('result');
  });
  it('blocks the action when the write budget is exhausted', async () => {
    check.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 });
    const action = vi.fn();
    await expect(
      protectServerAction(new Headers({ cookie: 'payload-lng=uk' }), action),
    ).rejects.toMatchObject({ status: 429 });
    expect(action).not.toHaveBeenCalled();
  });
  it('fails closed when Redis is unavailable without exposing its error', async () => {
    check.mockRejectedValue(new Error('private connection details'));
    const action = vi.fn();
    await expect(protectServerAction(new Headers(), action)).rejects.toMatchObject({ status: 503 });
    expect(action).not.toHaveBeenCalled();
  });
});
