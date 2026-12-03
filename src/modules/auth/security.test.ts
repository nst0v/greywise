import { beforeEach, describe, expect, it, vi } from 'vitest';

import { roles } from '@/modules/schema/constants';

const mocks = vi.hoisted(() => ({ eval: vi.fn(), payload: vi.fn() }));
vi.mock('@/lib/redis', () => ({ getReadyRedis: async () => ({ eval: mocks.eval }) }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: mocks.payload }));

import { authorizeRole, requireEntitlement, requireRole, requireUser } from './guards';
import { checkAuthRateLimit } from './rate-limit';

const user = { id: 1, roles: ['fan'], sessionVersion: 0, bannedAt: null, deletedAt: null };

describe('five-role authorization matrix', () => {
  it.each(roles)('allows only the explicitly permitted %s role', (role) => {
    for (const target of roles) {
      const attempt = () => authorizeRole({ ...user, roles: [role] }, [target]);
      if (role === target) expect(attempt).not.toThrow();
      else expect(attempt).toThrow('forbidden');
    }
  });
  it.each([
    null,
    { ...user, bannedAt: '2026-01-01' },
    { ...user, deletedAt: '2026-01-01' },
    { ...user, roles: ['unknown'] },
  ])('denies malformed and blocked identities', (identity) => {
    expect(() => authorizeRole(identity, roles)).toThrow('forbidden');
  });
  it('requires an authenticated account before all protected helpers', async () => {
    mocks.payload.mockResolvedValue({ auth: async () => ({ user: null }) });
    await expect(requireUser(new Headers())).rejects.toMatchObject({ status: 401 });
    await expect(requireRole(new Headers(), ['admin'])).rejects.toMatchObject({ status: 401 });
    await expect(requireEntitlement(new Headers(), 1)).rejects.toMatchObject({ status: 401 });
  });
});

describe('atomic credential limits', () => {
  beforeEach(() => mocks.eval.mockReset().mockResolvedValue(1));
  it('applies five attempts to both IP and normalized hashed email', async () => {
    await checkAuthRateLimit(new Headers(), ' Fan@Example.Invalid ');
    expect(mocks.eval.mock.calls[0]?.slice(1)).toEqual([
      2,
      expect.stringMatching(/^auth:ip:/u),
      expect.stringMatching(/^auth:email:[a-f0-9]{64}$/u),
      5,
    ]);
    expect(JSON.stringify(mocks.eval.mock.calls)).not.toContain('Example');
  });
  it('isolates polling from credential attempts', async () => {
    await checkAuthRateLimit(new Headers(), undefined, 60);
    expect(mocks.eval.mock.calls[0]?.[2]).toMatch(/^auth:poll:/u);
  });
  it('denies the sixth request and fails closed on Redis outage', async () => {
    mocks.eval.mockResolvedValueOnce(0).mockRejectedValueOnce(new Error('offline'));
    await expect(checkAuthRateLimit(new Headers(), 'fan@example.invalid')).rejects.toMatchObject({
      code: 'rateLimit',
      status: 429,
    });
    await expect(checkAuthRateLimit(new Headers())).rejects.toMatchObject({
      code: 'unavailable',
      status: 503,
    });
  });
});
