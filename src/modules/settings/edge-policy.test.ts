import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';

const policy = (maintenanceMode = false) => ({ features, maintenanceMode });
const fetcher = vi.fn<typeof globalThis.fetch>();
function deferred<T>() {
  const callbacks: { resolve?: (value: T) => void; reject?: (reason: Error) => void } = {};
  const promise = new Promise<T>((resolve, reject) => {
    callbacks.resolve = resolve;
    callbacks.reject = reject;
  });
  return {
    promise,
    resolve(value: T) {
      if (!callbacks.resolve) throw new Error('Missing deferred resolver');
      callbacks.resolve(value);
    },
    reject(error: Error) {
      if (!callbacks.reject) throw new Error('Missing deferred rejection');
      callbacks.reject(error);
    },
  };
}
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2040-01-02T03:04:05Z'));
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('edge policy upstream', () => {
  it('fetches only the configured origin without cookies or redirect following and caches briefly', async () => {
    fetcher.mockResolvedValue(Response.json(policy()));
    const { fetchSitePolicy } = await import('./edge-policy');
    expect(await fetchSitePolicy()).toEqual(policy());
    await fetchSitePolicy();
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, options] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe(new URL('/api/site-policy', env.NEXT_PUBLIC_SITE_URL).href);
    expect(options).toMatchObject({ cache: 'no-store', redirect: 'error' });
    expect(options).not.toHaveProperty('headers');
    expect(options).toHaveProperty('signal');
  });

  it('coalesces a cold 200-request burst into one upstream fetch and one parsed value', async () => {
    const upstream = deferred<Response>();
    fetcher.mockReturnValue(upstream.promise);
    const { fetchSitePolicy } = await import('./edge-policy');
    const requests = Array.from({ length: 200 }, () => fetchSitePolicy());
    expect(fetcher).toHaveBeenCalledOnce();
    upstream.resolve(Response.json(policy()));
    const results = await Promise.all(requests);
    expect(results).toHaveLength(200);
    expect(results.every((value) => value === results[0])).toBe(true);
    expect(results[0]).toEqual(policy());
    expect(await fetchSitePolicy()).toBe(results[0]);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('keeps coalescing while the successful HTTP response body is still being parsed', async () => {
    const body = deferred<unknown>();
    const json = vi.fn().mockReturnValue(body.promise);
    fetcher.mockResolvedValue({ ok: true, json } as unknown as Response);
    const { fetchSitePolicy } = await import('./edge-policy');
    const first = fetchSitePolicy();
    await Promise.resolve();
    const burst = Array.from({ length: 40 }, () => fetchSitePolicy());
    expect(fetcher).toHaveBeenCalledOnce();
    body.resolve(policy());
    expect(await Promise.all([first, ...burst])).toEqual(
      Array.from({ length: 41 }, () => policy()),
    );
    expect(json).toHaveBeenCalledOnce();
  });

  it.each(['network', 'timeout'] as const)(
    'rejects every cold waiter on %s failure and permits a later retry',
    async (kind) => {
      const upstream = deferred<Response>();
      fetcher.mockReturnValueOnce(upstream.promise).mockResolvedValueOnce(Response.json(policy()));
      const { fetchSitePolicy } = await import('./edge-policy');
      const requests = Array.from({ length: 200 }, () => fetchSitePolicy());
      const settled = Promise.allSettled(requests);
      const failure =
        kind === 'timeout'
          ? new DOMException('request timed out', 'TimeoutError')
          : new Error('network unavailable');
      upstream.reject(failure);
      const outcomes = await settled;
      expect(
        outcomes.every((result) => result.status === 'rejected' && result.reason === failure),
      ).toBe(true);
      expect(fetcher).toHaveBeenCalledOnce();
      expect(await fetchSitePolicy()).toEqual(policy());
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(await fetchSitePolicy()).toEqual(policy());
      expect(fetcher).toHaveBeenCalledTimes(2);
    },
  );

  it('uses a five-second TTL from successful completion and coalesces the next expired burst', async () => {
    const upstream = deferred<Response>();
    fetcher
      .mockReturnValueOnce(upstream.promise)
      .mockResolvedValueOnce(Response.json(policy(true)));
    const { fetchSitePolicy } = await import('./edge-policy');
    const first = fetchSitePolicy();
    vi.advanceTimersByTime(1000);
    upstream.resolve(Response.json(policy()));
    expect(await first).toEqual(policy());
    vi.advanceTimersByTime(4999);
    expect(await fetchSitePolicy()).toEqual(policy());
    expect(fetcher).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1);
    const values = await Promise.all(Array.from({ length: 200 }, () => fetchSitePolicy()));
    expect(values.every((value) => value.maintenanceMode)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each(['status', 'json', 'schema'] as const)(
    'fails closed after expiry on invalid %s and does not cache the failed refresh',
    async (kind) => {
      const invalid =
        kind === 'status'
          ? Response.json({}, { status: 503 })
          : kind === 'json'
            ? new Response('{invalid', { status: 200 })
            : Response.json({ features, maintenanceMode: 'enabled' });
      fetcher
        .mockResolvedValueOnce(Response.json(policy()))
        .mockResolvedValueOnce(invalid)
        .mockResolvedValueOnce(Response.json(policy(true)));
      const { fetchSitePolicy } = await import('./edge-policy');
      expect(await fetchSitePolicy()).toEqual(policy());
      vi.advanceTimersByTime(5000);
      const outcomes = await Promise.allSettled(
        Array.from({ length: 40 }, () => fetchSitePolicy()),
      );
      expect(outcomes.every((result) => result.status === 'rejected')).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(await fetchSitePolicy()).toEqual(policy(true));
      expect(fetcher).toHaveBeenCalledTimes(3);
      expect(await fetchSitePolicy()).toEqual(policy(true));
      expect(fetcher).toHaveBeenCalledTimes(3);
    },
  );
});
