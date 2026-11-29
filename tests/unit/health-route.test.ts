import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/health/route';
import { healthProbes } from '@/modules/health/probes';

vi.mock('@/modules/health/probes', () => ({
  healthProbes: {
    db: vi.fn<() => Promise<void>>(),
    redis: vi.fn<() => Promise<void>>(),
    storage: vi.fn<() => Promise<void>>(),
  },
}));

beforeEach(() => {
  vi.mocked(healthProbes.db).mockResolvedValue(undefined);
  vi.mocked(healthProbes.redis).mockResolvedValue(undefined);
  vi.mocked(healthProbes.storage).mockResolvedValue(undefined);
});

describe('anonymous readiness endpoint', () => {
  it('returns uncached dependency status and preserves a safe request ID', async () => {
    const response = await GET(
      new Request('http://localhost:3000/api/health', {
        headers: { 'x-request-id': 'test-health-request' },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toBe('test-health-request');
    expect(await response.json()).toEqual({
      status: 'ok',
      checks: { db: 'ok', redis: 'ok', storage: 'ok' },
    });
  });

  it('returns unavailable status while withholding dependency errors', async () => {
    vi.mocked(healthProbes.db).mockRejectedValue(new Error('postgres://private-password@host'));
    const response = await GET(new Request('http://localhost:3000/api/health'));
    expect(response.status).toBe(503);
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/u);
    expect(await response.json()).toEqual({
      status: 'error',
      checks: { db: 'error', redis: 'ok', storage: 'ok' },
    });
  });
});
