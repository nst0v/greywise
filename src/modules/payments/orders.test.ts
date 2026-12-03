import { beforeEach, describe, expect, it, vi } from 'vitest';

const level = vi.hoisted(() => vi.fn());
vi.mock('@/modules/entitlements', () => ({ getLevel: level }));

import { quoteOrder } from './orders';

import type { Order } from '@/payload-types';
import type { PayloadRequest } from 'payload';

const order = {
  currency: 'EUR',
  discount: 0,
  shippingCost: 100,
  items: [{ sku: 'shirt', titleSnapshot: 'shirt', price: 999, qty: 2 }],
} as Order;
const product = {
  isActive: true,
  variants: [{ sku: 'shirt' }],
  prices: [{ currency: 'EUR', amount: 1000, vipAmount: 800 }],
};
function request(find: ReturnType<typeof vi.fn>) {
  return { payload: { find } } as unknown as PayloadRequest;
}
beforeEach(() => level.mockResolvedValue(0));
describe('shop prices use purchased entitlements', () => {
  it('quotes the regular price then the VIP price from the same server policy', async () => {
    const req = request(vi.fn().mockResolvedValue({ docs: [product], hasNextPage: false }));
    expect(await quoteOrder(req, order)).toMatchObject({ subtotal: 2000, total: 2100 });
    level.mockResolvedValue(1);
    expect(await quoteOrder(req, order)).toMatchObject({ subtotal: 1600, total: 1700 });
  });
  it('reads all product pages and refuses a missing or unavailable currency price', async () => {
    const find = vi
      .fn()
      .mockResolvedValueOnce({ docs: [], hasNextPage: true })
      .mockResolvedValueOnce({ docs: [product], hasNextPage: false });
    expect(await quoteOrder(request(find), order)).toMatchObject({ total: 2100 });
    expect(find).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, overrideAccess: false }),
    );
    await expect(
      quoteOrder(
        request(
          vi.fn().mockResolvedValue({ docs: [{ ...product, prices: [] }], hasNextPage: false }),
        ),
        order,
      ),
    ).rejects.toMatchObject({ code: 'missing' });
  });
  it('rejects unsafe integer totals', async () => {
    const req = request(
      vi.fn().mockResolvedValue({
        docs: [{ ...product, prices: [{ currency: 'EUR', amount: Number.MAX_SAFE_INTEGER }] }],
        hasNextPage: false,
      }),
    );
    await expect(quoteOrder(req, order)).rejects.toMatchObject({ code: 'validation' });
  });
});
