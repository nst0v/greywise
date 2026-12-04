import { afterEach, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';

import { handleShopGet, handleShopPost } from './http';
import { collectShopInterest } from './interests';
import { shopMessage } from './notifications';
import { cartCookie, newCartToken, readCartToken } from './token';

vi.mock('./admin', () => ({ adjustStock: vi.fn(), getShopAdminData: vi.fn() }));
vi.mock('./cart', () => ({ changeCart: vi.fn() }));
vi.mock('./checkout', () => ({ beginCheckout: vi.fn(), quoteCheckout: vi.fn() }));
vi.mock('./exports', () => ({ exportOrdersCsv: vi.fn(), exportPackingSlip: vi.fn() }));
vi.mock('./interests', () => ({ collectShopInterest: vi.fn().mockResolvedValue({ ok: true }) }));
vi.mock('./orders', () => ({ cancelOrder: vi.fn(), updateOrderStatus: vi.fn() }));
vi.mock('./queries', () => ({
  getShopCart: vi.fn(),
  getShopCatalog: vi.fn(),
  getShopProduct: vi.fn(),
  shopViewer: vi.fn(),
  toShopCart: vi.fn(),
}));
vi.mock('@/lib/rate-limit', () => ({
  checkWriteRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));
vi.mock('@/modules/auth/guards', () => ({ requireUser: vi.fn(), requireRole: vi.fn() }));

afterEach(() => {
  Reflect.set(features, 'shopCheckout', false);
  vi.clearAllMocks();
});
describe('showcase HTTP boundary', () => {
  it.each(['cart', 'checkout', 'quote', 'cancel'])(
    'returns404 for %s before touching auth or accepting a write',
    async (action) => {
      Reflect.set(features, 'shopCheckout', false);
      const result = await handleShopPost(
        new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/shop/${action}`, {
          method: 'POST',
          body: '{}',
        }),
        action,
      );
      expect(result.status).toBe(404);
    },
  );
  it('hides guest cart reads but still accepts an opted-in interest', async () => {
    expect(
      (await handleShopGet(new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/shop/cart`), 'cart'))
        .status,
    ).toBe(404);
    const result = await handleShopPost(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/shop/interest`, {
        method: 'POST',
        headers: {
          origin: new URL(env.NEXT_PUBLIC_SITE_URL).origin,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          productId: 1,
          channel: 'email',
          email: 'fan@example.invalid',
          locale: 'ru',
        }),
      }),
      'interest',
    );
    expect(result.status).toBe(200);
    expect(collectShopInterest).toHaveBeenCalledOnce();
  });
  it('rejects cross-origin collection', async () => {
    const result = await handleShopPost(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/shop/interest`, {
        method: 'POST',
        headers: { origin: 'https://example.invalid' },
        body: '{}',
      }),
      'interest',
    );
    expect(result.status).toBe(403);
  });
  it('keeps bearer cart tokens only in secure same-site HTTP-only cookies', () => {
    const token = newCartToken();
    expect(readCartToken(new Headers({ cookie: cartCookie(token) }))).toBe(token);
    expect(readCartToken(new Headers({ cookie: 'greywiese-cart=invalid' }))).toBeUndefined();
    expect(cartCookie(token)).toContain('HttpOnly; SameSite=Lax');
  });
  it('renders independent Russian and Ukrainian order messages', () => {
    expect(shopMessage('ru', 'order', 'GW-TEST', 'paid').body).toContain('Оплата');
    expect(shopMessage('uk', 'order', 'GW-TEST', 'paid').body).toContain('Оплата');
    expect(shopMessage('uk', 'interest', 'Нотатник').subject).toContain('Нотатник');
  });
});
