import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { middleware } from './middleware';

describe('request routing', () => {
  it('routes the site root to Russian without browser language detection', () => {
    const response = middleware(
      new NextRequest('http://localhost:3000', {
        headers: { 'accept-language': 'uk' },
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3000/ru');
  });

  it.each(['/admin/login', '/api/health', '/api/users'])(
    'leaves infrastructure URL %s unchanged',
    (path) => {
      const response = middleware(
        new NextRequest(`http://localhost:3000${path}`, {
          headers: { 'x-request-id': 'trace_123' },
        }),
      );

      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('x-request-id')).toBe('trace_123');
      expect(response.headers.get('x-middleware-request-x-request-id')).toBe('trace_123');
    },
  );

  it('preserves the chosen Ukrainian locale and forwards request ids', () => {
    const response = middleware(
      new NextRequest('http://localhost:3000/uk', {
        headers: { 'x-request-id': 'trace-uk' },
      }),
    );

    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-request-x-request-id')).toBe('trace-uk');
    expect(response.headers.get('x-middleware-request-x-next-intl-locale')).toBe('uk');
  });

  it.each(['invalid request id', 'a'.repeat(100)])(
    'replaces an unsafe incoming request id',
    (requestId) => {
      const response = middleware(
        new NextRequest('http://localhost:3000/api/health', {
          headers: { 'x-request-id': requestId },
        }),
      );

      expect(response.headers.get('x-request-id')).toMatch(/^[a-f0-9-]{36}$/);
    },
  );
});
