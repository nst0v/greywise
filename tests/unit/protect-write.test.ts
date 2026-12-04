import { beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '@/lib/env';
import { checkWriteRateLimit } from '@/lib/rate-limit';
import { protectWrite } from '@/modules/security/protect-write';

vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: vi.fn() }));
vi.mock('@/modules/auth/rate-limit', () => ({ checkAuthRateLimit: vi.fn(async () => undefined) }));

const params = { params: Promise.resolve({ slug: ['users', 'login'] }) };
const request = new Request('http://localhost:3000/api/users/login', {
  method: 'POST',
  headers: { 'x-request-id': 'write-request', origin: env.NEXT_PUBLIC_SITE_URL },
});

beforeEach(() => {
  vi.mocked(checkWriteRateLimit).mockReset().mockResolvedValue({ allowed: true });
});

describe('Payload write protection', () => {
  it('bounds native JSON streams before Payload can buffer them, even without Content-Length', async () => {
    const handler = vi.fn();
    const oversized = new Request('http://localhost:3000/api/posts', {
      method: 'POST',
      headers: { origin: env.NEXT_PUBLIC_SITE_URL, 'content-type': 'application/json' },
      body: JSON.stringify({ body: 'x'.repeat(1024 * 1024) }),
    });
    expect(oversized.headers.has('content-length')).toBe(false);
    const response = await protectWrite(handler)(oversized, {
      params: Promise.resolve({ slug: ['posts'] }),
    });
    expect(response.status).toBe(413);
    expect(handler).not.toHaveBeenCalled();
  });

  it('passes a bounded native JSON body intact to Payload', async () => {
    const input = { title: 'Песня после встречи' };
    const handler = vi.fn(async (request: Request) => Response.json(await request.json()));
    const response = await protectWrite(handler)(
      new Request('http://localhost:3000/api/posts', {
        method: 'POST',
        headers: {
          origin: env.NEXT_PUBLIC_SITE_URL,
          'content-type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(input),
      }),
      { params: Promise.resolve({ slug: ['posts'] }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(input);
  });

  it.each([undefined, 'null', 'https://attacker.invalid'])(
    'rejects untrusted Origin %s before invoking the limiter',
    async (origin) => {
      const headers = new Headers({
        host: 'attacker.invalid',
        'x-forwarded-host': 'attacker.invalid',
      });
      if (origin) headers.set('origin', origin);
      const hostile = new Request(request.url, { method: 'POST', headers });
      const handler = vi.fn();
      const response = await protectWrite(handler)(hostile, params);
      expect(response.status).toBe(403);
      expect(checkWriteRateLimit).not.toHaveBeenCalled();
      expect(handler).not.toHaveBeenCalled();
    },
  );
  it('requires the portal reset flow and bounds native credential bodies before parsing', async () => {
    const handler = vi.fn();
    const reset = await protectWrite(handler)(request, {
      params: Promise.resolve({ slug: ['users', 'reset-password'] }),
    });
    expect(reset.status).toBe(403);
    const oversized = new Request(request.url, {
      method: 'POST',
      headers: { origin: env.NEXT_PUBLIC_SITE_URL },
      body: 'x'.repeat(16_385),
    });
    expect((await protectWrite(handler)(oversized, params)).status).toBe(413);
    expect(handler).not.toHaveBeenCalled();
  });
  it('never exposes anonymous first-registration', async () => {
    const handler = vi.fn();
    const response = await protectWrite(handler)(request, {
      params: Promise.resolve({ slug: ['users', 'first-register'] }),
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'registration_disabled' });
    expect(handler).not.toHaveBeenCalled();
    expect(checkWriteRateLimit).not.toHaveBeenCalled();
  });

  it('preserves underlying handler status and adds a correlation ID', async () => {
    const handler = vi.fn().mockResolvedValue(Response.json({ ok: true }, { status: 201 }));
    const response = await protectWrite(handler)(request, params);
    expect(response.status).toBe(201);
    expect(response.headers.get('x-request-id')).toBe('write-request');
    expect(handler).toHaveBeenCalledExactlyOnceWith(request, params);
  });

  it('handles a missing slug without changing the handler contract', async () => {
    const handler = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    expect((await protectWrite(handler)(request, { params: Promise.resolve({}) })).status).toBe(
      204,
    );
  });

  it('returns429 with the remaining interval and does not execute the write', async () => {
    vi.mocked(checkWriteRateLimit).mockResolvedValue({ allowed: false, retryAfterSeconds: 23 });
    const handler = vi.fn();
    const response = await protectWrite(handler)(request, params);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('23');
    expect(response.headers.get('x-request-id')).toBe('write-request');
    expect(await response.json()).toEqual({ error: 'rate_limit_exceeded' });
    expect(handler).not.toHaveBeenCalled();
  });

  it('fails closed if Redis is unavailable without disclosing its configuration', async () => {
    vi.mocked(checkWriteRateLimit).mockRejectedValue(new Error('redis://private-password@host'));
    const handler = vi.fn();
    const response = await protectWrite(handler)(request, params);
    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toBe('5');
    expect(await response.json()).toEqual({ error: 'temporarily_unavailable' });
    expect(handler).not.toHaveBeenCalled();
  });
});
