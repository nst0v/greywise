import { describe, expect, it, vi } from 'vitest';

import { cartProducts, cartView } from './cart';

import type { Cart, Product } from '@/payload-types';
import type { PayloadRequest } from 'payload';

describe('merged cart product lookup', () => {
  it('hydrates every product after two full carts merge', async () => {
    const products = Array.from({ length: 101 }, (_, index) => ({ id: index + 1 }));
    const find = vi
      .fn()
      .mockResolvedValueOnce({ docs: products.slice(0, 100), hasNextPage: true })
      .mockResolvedValueOnce({ docs: products.slice(100), hasNextPage: false });
    const req = { payload: { find } } as unknown as PayloadRequest;
    const cart = { items: products.map((product) => ({ product: product.id })) } as Cart;
    expect(await cartProducts(req, cart, 'ru')).toEqual(products);
    expect(find).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 100 }));
  });
  it('keeps new draft text and prices out of an old cart', () => {
    const cart = {
      id: 1,
      currency: 'EUR',
      items: [{ product: 2, sku: 'old-sku', qty: 1, unitPrice: 1500 }],
    } as Cart;
    const product = {
      id: 2,
      title: 'Unpublished replacement title',
      slug: 'unpublished-slug',
      isActive: true,
      _status: 'draft',
      variants: [{ sku: 'old-sku', stock: 5, reserved: 0 }],
      prices: [{ currency: 'EUR', amount: 9900 }],
    } as Product;
    expect(cartView(cart, [product], 0).items[0]).toMatchObject({
      title: 'old-sku',
      slug: '',
      unitPrice: 1500,
      available: 0,
      priceChanged: false,
    });
    expect(
      cartView(cart, [{ ...product, _status: 'published', minLevel: 1 }], 0).items[0],
    ).toMatchObject({ title: 'old-sku', slug: '', unitPrice: 1500, available: 0 });
  });
});
