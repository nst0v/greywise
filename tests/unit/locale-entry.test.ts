import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), findByID: vi.fn(), getPayloadClient: vi.fn() }));
vi.mock('@/lib/payload', () => ({ getPayloadClient: mocks.getPayloadClient }));

import { GET } from '@/app/route';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getPayloadClient.mockResolvedValue({ auth: mocks.auth, findByID: mocks.findByID });
});

describe('single root redirect', () => {
  it('uses Ukrainian browser preference and preserves query parameters', async () => {
    const response = await GET(
      new NextRequest('http://localhost:3000/?ref=instagram', {
        headers: { 'accept-language': 'ru,uk-UA;q=0.2' },
      }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('http://localhost:3000/uk?ref=instagram');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(mocks.getPayloadClient).not.toHaveBeenCalled();
  });
  it('uses fresh stored preference over a stale authenticated token and cookie', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 17, locale: 'ru' } });
    mocks.findByID.mockResolvedValue({ id: 17, locale: 'uk' });
    const response = await GET(
      new NextRequest('http://localhost:3000/', {
        headers: { cookie: 'payload-token=synthetic; NEXT_LOCALE=ru', 'accept-language': 'ru' },
      }),
    );
    expect(response.headers.get('location')).toBe('http://localhost:3000/uk');
    expect(mocks.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 17,
        overrideAccess: false,
        user: { id: 17, locale: 'ru' },
        select: { locale: true },
      }),
    );
  });
  it('ignores invalid/expired authentication and falls back to the cookie', async () => {
    mocks.auth.mockResolvedValue({ user: null });
    const response = await GET(
      new NextRequest('http://localhost:3000/', {
        headers: { cookie: 'payload-token=expired; NEXT_LOCALE=uk' },
      }),
    );
    expect(response.headers.get('location')).toBe('http://localhost:3000/uk');
    expect(mocks.findByID).not.toHaveBeenCalled();
  });
});
