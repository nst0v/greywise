import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as flags from '@/config/features';
import { features } from '@/config/features';
import { fetchSitePolicy } from '@/modules/settings/edge-policy';

import { middleware } from './middleware';

vi.mock('@/modules/settings/edge-policy', () => ({
  fetchSitePolicy: vi.fn(async () => ({ features, maintenanceMode: false })),
}));

afterEach(() => vi.restoreAllMocks());
describe('request routing', () => {
  it('replaces forged nonces, forwards the CSP to Next and emits a fresh nonce per request', async () => {
    const first = await middleware(
      new NextRequest('https://localhost:3000/admin/login', {
        headers: { 'x-nonce': 'forged', 'content-security-policy': "script-src 'unsafe-inline'" },
      }),
    );
    const second = await middleware(new NextRequest('https://localhost:3000/admin/login'));
    const nonce = first.headers.get('x-middleware-request-x-nonce');
    expect(nonce).toMatch(/^[a-zA-Z0-9+/]{32}$/u);
    expect(nonce).not.toBe(second.headers.get('x-middleware-request-x-nonce'));
    expect(first.headers.get('content-security-policy')).toContain(`'nonce-${nonce}'`);
    expect(first.headers.get('x-middleware-request-content-security-policy')).toBe(
      first.headers.get('content-security-policy'),
    );
  });

  it('never sends a request-controlled host to the site-policy fetcher', async () => {
    await middleware(new NextRequest('http://169.254.169.254/ru/music'));
    expect(fetchSitePolicy).toHaveBeenLastCalledWith();
  });
  it('keeps map pins independent of uploads and hides them with the club', async () => {
    const request = () =>
      new NextRequest('http://localhost:3000/api/fans/pins', { method: 'POST' });
    vi.mocked(fetchSitePolicy)
      .mockResolvedValueOnce({
        features: { ...features, fanUploads: false },
        maintenanceMode: false,
      })
      .mockResolvedValueOnce({ features: { ...features, fans: false }, maintenanceMode: false })
      .mockResolvedValueOnce({ features, maintenanceMode: true });
    expect((await middleware(request())).status).toBe(200);
    expect((await middleware(request())).status).toBe(404);
    expect((await middleware(request())).status).toBe(404);
  });

  it('applies CMS upload/media policy to custom APIs and keeps authorization routes available', async () => {
    for (const pathname of ['/api/fans/submit', '/api/media/gallery/12']) {
      vi.mocked(fetchSitePolicy).mockResolvedValueOnce({
        features: { ...features, fanUploads: false },
        maintenanceMode: false,
      });
      const response = await middleware(new NextRequest(`http://localhost:3000${pathname}`));
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('x-request-id')).toBeTruthy();
    }
    vi.mocked(fetchSitePolicy).mockResolvedValueOnce({ features, maintenanceMode: true });
    expect(
      (await middleware(new NextRequest('http://localhost:3000/api/media/audio/12'))).status,
    ).toBe(404);
    expect((await middleware(new NextRequest('http://localhost:3000/api/auth/login'))).status).toBe(
      200,
    );
  });

  it.each(['/ru/shop/cart', '/uk/shop/checkout', '/ru/shop/orders', '/uk/shop/orders/12'])(
    'returns a real404 before streaming a disabled merch page: %s',
    async (pathname) => {
      vi.spyOn(flags, 'isEnabled').mockImplementation((feature) => feature !== 'shopCheckout');
      const response = await middleware(new NextRequest(`http://localhost:3000${pathname}`));
      expect(response.status).toBe(404);
      expect(response.headers.get('x-middleware-rewrite')).toContain('/not-found');
      expect(response.headers.get('x-middleware-request-x-site-pathname')).toBe(pathname);
      expect(response.headers.get('x-middleware-request-x-next-intl-locale')).toBe(
        pathname.split('/')[1],
      );
    },
  );
  it('keeps catalog, products and subscription checkout available in showcase mode', async () => {
    vi.spyOn(flags, 'isEnabled').mockImplementation((feature) => feature !== 'shopCheckout');
    for (const pathname of ['/ru/shop', '/uk/shop/p/t-shirt', '/ru/checkout'])
      expect((await middleware(new NextRequest(`http://localhost:3000${pathname}`))).status).toBe(
        200,
      );
  });
  it('lets enabled shop routes reach their authenticated pages', async () => {
    vi.spyOn(flags, 'isEnabled').mockReturnValue(true);
    vi.mocked(fetchSitePolicy).mockResolvedValueOnce({
      features: { ...features, shopCheckout: true },
      maintenanceMode: false,
    });
    expect(
      (await middleware(new NextRequest('http://localhost:3000/ru/shop/checkout'))).status,
    ).toBe(200);
  });
  it('leaves root negotiation to the authenticated Node route', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000', { headers: { 'accept-language': 'uk' } }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });
  it.each(['/admin/login', '/api/health', '/api/users', '/webhooks/provider', '/de', '/en/about'])(
    'does not prepend a locale to %s',
    async (path) => {
      const response = await middleware(
        new NextRequest(`http://localhost:3000${path}`, {
          headers: { 'x-request-id': 'trace_123' },
        }),
      );
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('x-request-id')).toBe('trace_123');
      expect(response.headers.get('x-middleware-request-x-request-id')).toBe('trace_123');
      expect(response.headers.get('x-middleware-request-x-site-pathname')).toBe(path);
    },
  );
  it('preserves Ukrainian and forwards the route for namespace loading', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/uk/about', {
        headers: { 'x-request-id': 'trace-uk' },
      }),
    );
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-request-x-next-intl-locale')).toBe('uk');
    expect(response.headers.get('x-middleware-request-x-site-pathname')).toBe('/uk/about');
  });
  it.each([
    ['uk', 'uk'],
    ['ru', 'ru'],
    ['invalid', 'ru'],
    ['uk&locale=ru', 'ru'],
    ['', 'ru'],
  ])('forwards only a supported styleguide query locale: %s', async (query, expectedLocale) => {
    const response = await middleware(
      new NextRequest(`http://localhost:3000/styleguide?locale=${query}`, {
        headers: { 'x-styleguide-locale': 'untrusted' },
      }),
    );
    expect(response.headers.get('x-middleware-request-x-styleguide-locale')).toBe(expectedLocale);
  });
  it('does not trust the styleguide locale header on other routes', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/ru/about?locale=uk', {
        headers: { 'x-styleguide-locale': 'uk' },
      }),
    );
    expect(response.headers.get('x-middleware-request-x-styleguide-locale')).toBeNull();
  });
  it.each(['invalid request id', 'a'.repeat(100)])(
    'replaces unsafe request ids',
    async (requestId) => {
      const response = await middleware(
        new NextRequest('http://localhost:3000/api/health', {
          headers: { 'x-request-id': requestId },
        }),
      );
      expect(response.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
    },
  );
});
