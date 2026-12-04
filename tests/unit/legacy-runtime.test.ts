import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/modules/settings/edge-policy', () => ({
  fetchSitePolicy: async () => ({ features: { music: true }, maintenanceMode: false }),
}));

vi.mock('@/modules/migration/redirects', () => ({
  resolveLegacyRedirect: vi.fn(async () => null),
}));

import { GET } from '@/app/api/content/legacy/route';
import { middleware } from '@/middleware';
import { resolveLegacyRedirect } from '@/modules/migration/redirects';

beforeEach(() => vi.mocked(resolveLegacyRedirect).mockReset());
describe('runtime legacy URL routing', () => {
  it('resolves query-based WordPress links before path fallbacks and returns an exact 301', async () => {
    vi.mocked(resolveLegacyRedirect).mockImplementation(async (path) =>
      path === '/index.php?p=42' ? '/ru/journal/pesnya' : null,
    );
    const response = await GET(
      new Request('http://localhost:3000/api/content/legacy?p=42', {
        headers: { 'x-legacy-source-path': '/index.php?p=42' },
      }),
    );
    expect(response.status).toBe(301);
    expect(new URL(response.headers.get('location') ?? '').pathname).toBe('/ru/journal/pesnya');
    expect(resolveLegacyRedirect).toHaveBeenCalledTimes(1);
    expect(resolveLegacyRedirect).toHaveBeenCalledWith('/index.php?p=42');
  });
  it('preserves tracking queries when a path-only rule matches', async () => {
    vi.mocked(resolveLegacyRedirect).mockImplementation(async (path) =>
      path === '/song.htm' ? '/ru/journal/pesnya' : null,
    );
    const response = await GET(
      new Request('http://localhost:3000/api/content/legacy?utm_source=instagram', {
        headers: { 'x-legacy-source-path': '/song.htm?utm_source=instagram' },
      }),
    );
    expect(response.status).toBe(301);
    expect(new URL(response.headers.get('location') ?? '').search).toBe('?utm_source=instagram');
  });
  it('matches WordPress identity queries when Instagram adds tracking parameters', async () => {
    vi.mocked(resolveLegacyRedirect).mockImplementation(async (path) =>
      path === '/?p=42' ? '/ru/journal/pesnya' : null,
    );
    const response = await GET(
      new Request('http://localhost:3000/api/content/legacy?p=42&utm_source=instagram&igshid=abc', {
        headers: {
          host: 'www.greywiese.blog',
          'x-legacy-source-path': '/?p=42&utm_source=instagram&igshid=abc',
        },
      }),
    );
    expect(response.status).toBe(301);
    const destination = new URL(response.headers.get('location') ?? '');
    expect(destination.pathname).toBe('/ru/journal/pesnya');
    expect(destination.searchParams.get('utm_source')).toBe('instagram');
    expect(resolveLegacyRedirect).toHaveBeenLastCalledWith('/?p=42');
  });
  it('forwards apex/www roots and source query keys without an internal parameter collision', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/?p=42&pathname=original', {
        headers: { host: 'www.greywiese.blog' },
      }),
    );
    expect(response.headers.get('x-middleware-rewrite')).toContain(
      '/api/content/legacy?p=42&pathname=original',
    );
    expect(response.headers.get('x-middleware-request-x-legacy-source-path')).toBe(
      '/?p=42&pathname=original',
    );
  });
  it('overwrites a forged source-path header on ordinary requests', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/ru/music', {
        headers: { 'x-legacy-source-path': '/admin' },
      }),
    );
    expect(response.headers.get('x-middleware-request-x-legacy-source-path')).toBeNull();
  });
  it('returns 404 for unmapped or unpublished targets', async () => {
    vi.mocked(resolveLegacyRedirect).mockResolvedValue(null);
    expect(
      (
        await GET(
          new Request('http://localhost:3000/api/content/legacy', {
            headers: { 'x-legacy-source-path': '/missing.php' },
          }),
        )
      ).status,
    ).toBe(404);
  });
});
