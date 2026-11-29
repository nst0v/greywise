import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkHealth, type HealthProbes } from '@/modules/health/service';

function healthyProbes(): HealthProbes {
  return {
    db: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    redis: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    storage: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('dependency readiness', () => {
  it('reports all dependencies ready', async () => {
    const onFailure = vi.fn();
    expect(await checkHealth(healthyProbes(), onFailure)).toEqual({
      status: 'ok',
      checks: { db: 'ok', redis: 'ok', storage: 'ok' },
    });
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('reports a dependency failure without leaking error details', async () => {
    const probes = healthyProbes();
    probes.storage = vi.fn().mockRejectedValue(new Error('secret-hostname-and-credentials'));
    const onFailure = vi.fn();
    const result = await checkHealth(probes, onFailure);
    expect(result).toEqual({
      status: 'error',
      checks: { db: 'ok', redis: 'ok', storage: 'error' },
    });
    expect(onFailure).toHaveBeenCalledExactlyOnceWith('storage');
    expect(JSON.stringify(result)).not.toContain('credentials');
  });

  it('bounds slow probes while checking independent dependencies concurrently', async () => {
    vi.useFakeTimers();
    const probes = healthyProbes();
    probes.db = () => new Promise<void>(() => undefined);
    const result = checkHealth(probes, vi.fn(), 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(await result).toEqual({
      status: 'error',
      checks: { db: 'error', redis: 'ok', storage: 'ok' },
    });
    expect(probes.redis).toHaveBeenCalledOnce();
    expect(probes.storage).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('handles synchronous adapter failures', async () => {
    const probes = healthyProbes();
    probes.db = () => {
      throw new Error('adapter failed before returning its promise');
    };
    expect((await checkHealth(probes, vi.fn())).checks.db).toBe('error');
  });
});
