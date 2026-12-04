import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as flags from '@/config/features';

import { middleware } from './middleware';

afterEach(() => vi.restoreAllMocks());
describe('request routing', () => {
  it.each(['/ru/shop/cart', '/uk/shop/checkout', '/ru/shop/orders', '/uk/shop/orders/12'])(
    'returns a real404 before streaming a disabled merch page: %s',
    (pathname) => {
      vi.spyOn(flags, 'isEnabled').mockImplementation((feature) => feature !== 'shopCheckout');
      const response = middleware(new NextRequest(`http://localhost:3000${pathname}`));
      expect(response.status).toBe(404);
      expect(response.headers.get('x-middleware-rewrite')).toContain('/not-found');
      expect(response.headers.get('x-middleware-request-x-site-pathname')).toBe(pathname);
      expect(response.headers.get('x-middleware-request-x-next-intl-locale')).toBe(
        pathname.split('/')[1],
      );
    },
  );
  it('keeps catalog, products and subscription checkout available in showcase mode', () => {
    vi.spyOn(flags, 'isEnabled').mockImplementation((feature) => feature !== 'shopCheckout');
    for (const pathname of ['/ru/shop', '/uk/shop/p/t-shirt', '/ru/checkout'])
      expect(middleware(new NextRequest(`http://localhost:3000${pathname}`)).status).toBe(200);
  });
  it('lets enabled shop routes reach their authenticated pages', () => {
    vi.spyOn(flags, 'isEnabled').mockReturnValue(true);
    expect(middleware(new NextRequest('http://localhost:3000/ru/shop/checkout')).status).toBe(200);
  });
  it('leaves root negotiation to the authenticated Node route', () => {
    const response = middleware(
      new NextRequest('http://localhost:3000', { headers: { 'accept-language': 'uk' } }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });
  it.each(['/admin/login', '/api/health', '/api/users', '/webhooks/provider', '/de', '/en/about'])(
    'does not prepend a locale to %s',
    (path) => {
      const response = middleware(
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
  it('preserves Ukrainian and forwards the route for namespace loading', () => {
    const response = middleware(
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
  ])('forwards only a supported styleguide query locale: %s', (query, expectedLocale) => {
    const response = middleware(
      new NextRequest(`http://localhost:3000/styleguide?locale=${query}`, {
        headers: { 'x-styleguide-locale': 'untrusted' },
      }),
    );
    expect(response.headers.get('x-middleware-request-x-styleguide-locale')).toBe(expectedLocale);
  });
  it('does not trust the styleguide locale header on other routes', () => {
    const response = middleware(
      new NextRequest('http://localhost:3000/ru/about?locale=uk', {
        headers: { 'x-styleguide-locale': 'uk' },
      }),
    );
    expect(response.headers.get('x-middleware-request-x-styleguide-locale')).toBeNull();
  });
  it.each(['invalid request id', 'a'.repeat(100)])('replaces unsafe request ids', (requestId) => {
    const response = middleware(
      new NextRequest('http://localhost:3000/api/health', {
        headers: { 'x-request-id': requestId },
      }),
    );
    expect(response.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
  });
});
