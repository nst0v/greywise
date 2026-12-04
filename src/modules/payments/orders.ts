import 'server-only';

import { getLevel } from '@/modules/entitlements';

import { PaymentError } from './schema';

import type { Order, Product } from '@/payload-types';
import type { PayloadRequest } from 'payload';

export async function quoteOrder(req: PayloadRequest, order: Order) {
  if (order.cart && order.reservationExpiresAt) {
    if (Date.parse(order.reservationExpiresAt) <= Date.now())
      throw new PaymentError('conflict', 409);
    return {
      items: order.items,
      subtotal: order.subtotal,
      total: order.total,
      promo: order.promo,
      reservationExpiresAt: order.reservationExpiresAt,
    };
  }
  const skus = order.items.map((item) => item.sku);
  const products: Product[] = [];
  for (let page = 1; ; page++) {
    const result = await req.payload.find({
      collection: 'products',
      req,
      overrideAccess: false,
      depth: 0,
      page,
      limit: 100,
      where: { 'variants.sku': { in: skus } },
    });
    products.push(...result.docs);
    if (!result.hasNextPage) break;
  }
  const level = await getLevel(req);
  const items = order.items.map((item) => {
    const product = products.find((product) =>
      product.variants.some((variant) => variant.sku === item.sku),
    );
    const price = product?.prices.find((price) => price.currency === order.currency);
    if (!product?.isActive || !price) throw new PaymentError('missing', 404);
    return {
      ...item,
      price: level > 0 && price.vipAmount != null ? price.vipAmount : price.amount,
    };
  });
  const subtotal = items.reduce((sum, item) => sum + BigInt(item.price) * BigInt(item.qty), 0n);
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER) || BigInt(order.discount) > subtotal)
    throw new PaymentError('validation');
  const total = subtotal - BigInt(order.discount) + BigInt(order.shippingCost);
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new PaymentError('validation');
  return { items, subtotal: Number(subtotal), total: Number(total) };
}
