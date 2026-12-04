import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const mocks = vi.hoisted(() => ({ enabled: vi.fn(), rate: vi.fn(), user: vi.fn(), role: vi.fn() }));
const services = vi.hoisted(() => ({
  adjustStock: vi.fn(),
  getShopAdminData: vi.fn(),
  changeCart: vi.fn(),
  beginCheckout: vi.fn(),
  quoteCheckout: vi.fn(),
  exportOrdersCsv: vi.fn(),
  exportPackingSlip: vi.fn(),
  collectShopInterest: vi.fn(),
  cancelOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
  getShopCart: vi.fn(),
  getShopCatalog: vi.fn(),
  getShopProduct: vi.fn(),
  shopViewer: vi.fn(),
  toShopCart: vi.fn(),
}));
vi.mock('@/config/features', async (original) => ({
  ...(await original<typeof import('@/config/features')>()),
  isEnabled: mocks.enabled,
}));
vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: mocks.rate }));
vi.mock('@/modules/auth/guards', () => ({ requireUser: mocks.user, requireRole: mocks.role }));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: vi.fn(() => {
    throw new Error('HTTP tests must not initialize a database');
  }),
}));
vi.mock('./admin', () => services);
vi.mock('./cart', () => services);
vi.mock('./checkout', () => services);
vi.mock('./exports', () => services);
vi.mock('./interests', () => services);
vi.mock('./orders', () => services);
vi.mock('./queries', () => services);

import { env } from '@/lib/env';
import { AuthError } from '@/modules/auth/errors';
import { PaymentError } from '@/modules/payments/schema';

import { handleShopGet, handleShopPost, shopErrorResponse } from './http';
import { ShopError } from './schema';
import { cartCookieName } from './token';

const payload = { syntheticBoundary: true };
const user = { id: 7, roles: ['fan'] };
const context = { payload, user };
const token = 'a'.repeat(43);
const base = new URL('/api/shop/', env.NEXT_PUBLIC_SITE_URL).href;
const origin = new URL(env.NEXT_PUBLIC_SITE_URL).origin;
function request(action: string, input: unknown = {}, headers: Record<string, string> = {}) {
  return new Request(`${base}${action}`, {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      cookie: `${cartCookieName}=${token}`,
      ...headers,
    },
    body: JSON.stringify(input),
  });
}
function get(action: string, query = '') {
  return handleShopGet(new Request(`${base}${action}${query}`), action);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.enabled.mockReturnValue(true);
  mocks.rate.mockResolvedValue({ allowed: true });
  mocks.user.mockResolvedValue(context);
  mocks.role.mockResolvedValue(context);
  for (const service of Object.values(services)) service.mockResolvedValue({ ok: true });
  services.shopViewer.mockResolvedValue(context);
  services.toShopCart.mockReturnValue({ items: [], total: 0 });
  services.exportOrdersCsv.mockResolvedValue('number,total\nTEST-7,1000');
  services.exportPackingSlip.mockResolvedValue(Buffer.from('%PDF-synthetic'));
});

describe('shop HTTP read access and download boundaries', () => {
  it.each(['product', 'catalog', 'cart', 'admin-data', 'export', 'packing-slip'])(
    'hides disabled shop %s before touching data or authorization',
    async (action) => {
      mocks.enabled.mockReturnValue(false);
      expect((await get(action)).status).toBe(404);
      expect(mocks.role).not.toHaveBeenCalled();
      expect(Object.values(services).every((service) => service.mock.calls.length === 0)).toBe(
        true,
      );
    },
  );
  it.each(['?locale=en', '?currency=USD', '?page=0', '?page=10001', '?page=1.5'])(
    'rejects invalid public query %s before service calls',
    async (query) => {
      const result = await get('catalog', query);
      expect(result.status).toBe(400);
      expect(await result.json()).toEqual({ ok: false, error: 'validation' });
      expect(services.getShopCatalog).not.toHaveBeenCalled();
    },
  );
  it('passes explicit locale and currency to a public product projection', async () => {
    const result = await get('product', '?locale=uk&currency=UAH&slug=notatnyk');
    expect(result.status).toBe(200);
    expect(services.getShopProduct).toHaveBeenCalledWith(
      'uk',
      expect.any(Headers),
      'notatnyk',
      'UAH',
    );
    expect(mocks.role).not.toHaveBeenCalled();
    expect(result.headers.get('cache-control')).toBe('private, no-store');
  });
  it.each(['', '?slug=', `?slug=${'a'.repeat(201)}`])(
    'validates product slug at the HTTP boundary',
    async (query) => {
      expect((await get('product', query)).status).toBe(400);
      expect(services.getShopProduct).not.toHaveBeenCalled();
    },
  );
  it('returns a missing projection as 404 and delegates catalog filters unchanged', async () => {
    services.getShopProduct.mockResolvedValue(null);
    expect((await get('product', '?slug=missing')).status).toBe(404);
    expect((await get('catalog', '?locale=uk&category=music')).status).toBe(200);
    expect(services.getShopCatalog).toHaveBeenCalledWith('uk', expect.any(Headers), {
      locale: 'uk',
      category: 'music',
    });
  });
  it('keeps cart reads behind the checkout deployment flag', async () => {
    mocks.enabled.mockImplementation((name: string) => name !== 'shopCheckout');
    expect((await get('cart')).status).toBe(404);
    expect(services.getShopCart).not.toHaveBeenCalled();
  });
  it.each(['admin-data', 'export', 'packing-slip'])(
    'requires artist/admin authorization before %s data',
    async (action) => {
      const result = await get(action, '?locale=uk&page=2&id=42');
      expect(result.status).toBe(200);
      expect(mocks.role).toHaveBeenCalledWith(expect.any(Headers), ['admin', 'artist']);
      if (action === 'admin-data')
        expect(services.getShopAdminData).toHaveBeenCalledWith(payload, user, 'uk', 2);
      if (action === 'export') {
        expect(services.exportOrdersCsv).toHaveBeenCalledWith(payload, user, 'uk', 2);
        expect(result.headers.get('content-type')).toContain('text/csv');
        expect(result.headers.get('content-disposition')).toBe(
          'attachment; filename="greywiese-orders-2.csv"',
        );
      }
      if (action === 'packing-slip') {
        expect(services.exportPackingSlip).toHaveBeenCalledWith(payload, user, 'uk', 42);
        expect(result.headers.get('content-type')).toBe('application/pdf');
        expect(result.headers.get('content-disposition')).toBe(
          'attachment; filename="order-42.pdf"',
        );
      }
      expect(result.headers.get('cache-control')).toBe('private, no-store');
    },
  );
  it('keeps order exports unavailable after an authorization denial', async () => {
    mocks.role.mockRejectedValue(new AuthError('forbidden', 403));
    expect((await get('export')).status).toBe(403);
    expect(services.exportOrdersCsv).not.toHaveBeenCalled();
  });
  it.each(['?id=0', '?id=-1', '?id=1.5', '?id=bad'])(
    'validates packing slip identifiers after authorization',
    async (query) => {
      expect((await get('packing-slip', query)).status).toBe(400);
      expect(services.exportPackingSlip).not.toHaveBeenCalled();
    },
  );
  it('returns unknown read actions as a private 404', async () => {
    const result = await get('missing');
    expect(result.status).toBe(404);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('shop HTTP write origin, body and rate boundaries', () => {
  it.each([
    'interest',
    'cart',
    'checkout',
    'quote',
    'cancel',
    'admin-stock',
    'admin-order',
    'admin-refund',
  ])('rejects foreign origin before authorization or rate consumption for %s', async (action) => {
    const result = await handleShopPost(
      request(action, {}, { origin: 'https://outside.invalid' }),
      action,
    );
    expect(result.status).toBe(403);
    expect(mocks.rate).not.toHaveBeenCalled();
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.role).not.toHaveBeenCalled();
  });
  it('rejects a missing Origin and forged forwarding headers', async () => {
    const candidate = request(
      'interest',
      {},
      {
        host: new URL(base).host,
        'x-forwarded-host': new URL(base).host,
        'x-forwarded-proto': 'https',
      },
    );
    candidate.headers.delete('origin');
    expect((await handleShopPost(candidate, 'interest')).status).toBe(403);
    expect(services.collectShopInterest).not.toHaveBeenCalled();
  });
  it('returns the retry budget without reading or mutating a cart', async () => {
    mocks.rate.mockResolvedValue({ allowed: false, retryAfterSeconds: 37 });
    const result = await handleShopPost(request('cart'), 'cart');
    expect(result.status).toBe(429);
    expect(result.headers.get('retry-after')).toBe('37');
    expect(services.changeCart).not.toHaveBeenCalled();
    expect(mocks.user).not.toHaveBeenCalled();
  });
  it('fails closed on a limiter outage without exposing infrastructure errors', async () => {
    mocks.rate.mockRejectedValue(new Error('redis://private-credentials'));
    const result = await handleShopPost(request('interest'), 'interest');
    expect(result.status).toBe(503);
    expect(await result.json()).toEqual({ ok: false, error: 'unavailable' });
    expect(services.collectShopInterest).not.toHaveBeenCalled();
  });
  it.each(['invalid', 'oversized'] as const)(
    'rejects an %s JSON body before service or authorization work',
    async (kind) => {
      const candidate = new Request(`${base}interest`, {
        method: 'POST',
        headers: { origin },
        body: kind === 'invalid' ? '{broken' : JSON.stringify({ details: 'a'.repeat(16384) }),
      });
      expect((await handleShopPost(candidate, 'interest')).status).toBe(
        kind === 'invalid' ? 400 : 413,
      );
      expect(services.collectShopInterest).not.toHaveBeenCalled();
      expect(mocks.user).not.toHaveBeenCalled();
    },
  );
  it.each(['cart', 'checkout', 'quote', 'cancel', 'unknown'])(
    'honors disabled checkout before accepting %s input',
    async (action) => {
      mocks.enabled.mockImplementation((name: string) => name !== 'shopCheckout');
      expect((await handleShopPost(request(action), action)).status).toBe(404);
      expect(mocks.rate).not.toHaveBeenCalled();
    },
  );
  it('still permits explicit interest registration when checkout is disabled', async () => {
    mocks.enabled.mockImplementation((name: string) => name !== 'shopCheckout');
    expect(
      (await handleShopPost(request('interest', { productId: 42, locale: 'uk' }), 'interest'))
        .status,
    ).toBe(200);
    expect(services.collectShopInterest).toHaveBeenCalledWith(expect.any(Headers), {
      productId: 42,
      locale: 'uk',
    });
    expect(mocks.user).not.toHaveBeenCalled();
  });
});

describe('shop HTTP mutations keep member and bearer cart identities separate', () => {
  it.each(['cart', 'checkout', 'quote'])(
    'passes the existing cookie token to %s without trusting a body identity',
    async (action) => {
      const body = { locale: 'uk', productId: 42 };
      const result = await handleShopPost(request(action, body), action);
      expect(result.status).toBe(200);
      const service =
        action === 'cart'
          ? services.changeCart
          : action === 'checkout'
            ? services.beginCheckout
            : services.quoteCheckout;
      expect(service).toHaveBeenCalledWith(payload, user, token, body);
      if (action === 'cart' || action === 'checkout') {
        expect(result.headers.get('set-cookie')).toContain(`${cartCookieName}=${token}`);
        expect(result.headers.get('set-cookie')).toContain('HttpOnly; SameSite=Lax');
      } else expect(result.headers.get('set-cookie')).toBeNull();
    },
  );
  it.each(['cart', 'checkout', 'quote'])(
    'replaces an invalid cookie token for %s with a fresh random bearer',
    async (action) => {
      const result = await handleShopPost(
        request(action, {}, { cookie: `${cartCookieName}=forged` }),
        action,
      );
      expect(result.status).toBe(200);
      const service =
        action === 'cart'
          ? services.changeCart
          : action === 'checkout'
            ? services.beginCheckout
            : services.quoteCheckout;
      expect(service.mock.calls[0]?.[2]).toMatch(/^[a-zA-Z0-9_-]{43}$/u);
      expect(service.mock.calls[0]?.[2]).not.toBe('forged');
    },
  );
  it.each(['checkout', 'quote', 'cancel'])(
    'never dispatches %s after member authentication fails',
    async (action) => {
      mocks.user.mockRejectedValue(new AuthError('forbidden', 403));
      expect((await handleShopPost(request(action), action)).status).toBe(403);
      expect(services.beginCheckout).not.toHaveBeenCalled();
      expect(services.quoteCheckout).not.toHaveBeenCalled();
      expect(services.cancelOrder).not.toHaveBeenCalled();
    },
  );
  it('passes cancellation with only a validated order identifier to its ownership-enforcing service', async () => {
    expect((await handleShopPost(request('cancel', { orderId: 42 }), 'cancel')).status).toBe(200);
    expect(services.cancelOrder).toHaveBeenCalledWith(payload, user, { orderId: 42 });
  });
  it.each([{ orderId: 0 }, { orderId: -1 }, { orderId: 42, user: 8 }, { orderId: 42, amount: 1 }])(
    'rejects invalid or mass-assigned cancellation %j',
    async (body) => {
      expect((await handleShopPost(request('cancel', body), 'cancel')).status).toBe(400);
      expect(services.cancelOrder).not.toHaveBeenCalled();
    },
  );
  it.each(['admin-stock', 'admin-order', 'admin-refund'])(
    'uses only artist/admin authorization for %s',
    async (action) => {
      const result = await handleShopPost(request(action, { orderId: 42 }), action);
      expect(result.status).toBe(200);
      expect(mocks.role).toHaveBeenCalledWith(expect.any(Headers), ['admin', 'artist']);
      expect(mocks.user).not.toHaveBeenCalled();
      if (action === 'admin-stock')
        expect(services.adjustStock).toHaveBeenCalledWith(payload, user, { orderId: 42 });
      if (action === 'admin-order')
        expect(services.updateOrderStatus).toHaveBeenCalledWith(payload, user, { orderId: 42 });
      if (action === 'admin-refund')
        expect(services.updateOrderStatus).toHaveBeenCalledWith(payload, user, {
          orderId: 42,
          status: 'refunded',
        });
    },
  );
  it('does not let refund callers supply their own status or payment amount', async () => {
    expect(
      (
        await handleShopPost(
          request('admin-refund', { orderId: 42, status: 'shipped' }),
          'admin-refund',
        )
      ).status,
    ).toBe(400);
    expect(services.updateOrderStatus).not.toHaveBeenCalled();
  });
  it('returns an unknown authenticated action as 404 without a mutation', async () => {
    expect((await handleShopPost(request('unknown'), 'unknown')).status).toBe(404);
    expect(services.updateOrderStatus).not.toHaveBeenCalled();
  });
});

describe('shop error responses contain stable public codes only', () => {
  it.each([
    [new ShopError('missing', 404), 404, 'missing'],
    [new AuthError('forbidden', 403), 403, 'forbidden'],
    [new PaymentError('conflict', 409), 409, 'conflict'],
    [new z.ZodError([]), 400, 'validation'],
    [new Error('private-provider-key'), 503, 'unavailable'],
  ])(
    'normalizes a domain error without reflecting private messages',
    async (error, status, code) => {
      const result = shopErrorResponse(error);
      expect(result.status).toBe(status);
      expect(await result.json()).toEqual({ ok: false, error: code });
      expect(result.headers.get('cache-control')).toBe('private, no-store');
    },
  );
});
