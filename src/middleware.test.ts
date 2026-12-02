import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { middleware } from './middleware';

describe('request routing', () => {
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
