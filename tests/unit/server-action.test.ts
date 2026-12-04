import { describe, expect, it, vi } from 'vitest';

const check = vi.hoisted(() => vi.fn());
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: check }));

import { env } from '../../src/lib/env';
import { protectServerAction } from '../../src/modules/security/server-action';

describe('admin server actions', () => {
  it.each([undefined, 'null', 'https://attacker.invalid'])(
    'rejects untrusted Origin %s before invoking the limiter',
    async (origin) => {
      check.mockClear();
      const action = vi.fn();
      const headers = new Headers({
        host: 'attacker.invalid',
        'x-forwarded-host': 'attacker.invalid',
      });
      if (origin) headers.set('origin', origin);
      await expect(protectServerAction(headers, action)).rejects.toMatchObject({ status: 403 });
      expect(check).not.toHaveBeenCalled();
      expect(action).not.toHaveBeenCalled();
    },
  );
  it('runs an allowed action', async () => {
    check.mockResolvedValue({ allowed: true });
    await expect(
      protectServerAction(new Headers({ origin: env.NEXT_PUBLIC_SITE_URL }), async () => 'result'),
    ).resolves.toBe('result');
  });
  it('blocks the action when the write budget is exhausted', async () => {
    check.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 });
    const action = vi.fn();
    await expect(
      protectServerAction(
        new Headers({ cookie: 'payload-lng=uk', origin: env.NEXT_PUBLIC_SITE_URL }),
        action,
      ),
    ).rejects.toMatchObject({ status: 429 });
    expect(action).not.toHaveBeenCalled();
  });
  it('fails closed when Redis is unavailable without exposing its error', async () => {
    check.mockRejectedValue(new Error('private connection details'));
    const action = vi.fn();
    await expect(
      protectServerAction(new Headers({ origin: env.NEXT_PUBLIC_SITE_URL }), action),
    ).rejects.toMatchObject({ status: 503 });
    expect(action).not.toHaveBeenCalled();
  });
});
