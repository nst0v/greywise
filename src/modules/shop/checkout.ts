import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { getLevel } from '@/modules/entitlements';
import { startCheckout } from '@/modules/payments/checkout';
import { quotePromo, reservePromo } from '@/modules/payments/promos';

import { cartProducts, cartView, loadCart } from './cart';
import { lockProducts } from './inventory';
import { dropOpensAt, productIsAvailable } from './policy';
import { shopCheckoutSchema, ShopError } from './schema';
import { deliveryProviders } from './shipping';
import { shopTransaction } from './transaction';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export async function quoteCheckout(payload: Payload, user: User, token: string, raw: unknown) {
  if (!isEnabled('shop') || !isEnabled('shopCheckout')) throw new ShopError('disabled', 404);
  const parsed = z
    .object({
      currency: shopCheckoutSchema.shape.currency,
      locale: shopCheckoutSchema.shape.locale,
      promoCode: shopCheckoutSchema.shape.promoCode,
      shippingMethod: shopCheckoutSchema.shape.shippingMethod.optional(),
    })
    .strict()
    .safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  const input = parsed.data;
  return shopTransaction(payload, user, token, async (req, db) => {
    const cart = await loadCart(req, db, token, input.currency, input.locale);
    if (cart.currency !== input.currency) throw new ShopError('currencyLocked', 409);
    const view = cartView(cart, await cartProducts(req, cart, input.locale), await getLevel(req));
    if (!view.items.length) throw new ShopError('validation');
    const delivery = deliveryProviders
      .find((provider) => provider.id === (input.shippingMethod ?? 'pickup'))
      ?.quote(cart.currency);
    if (!delivery?.available) throw new ShopError('shipping', 409);
    const promo = input.promoCode
      ? await quotePromo(req, input.promoCode, view.subtotal, cart.currency)
      : null;
    const discount = promo ? view.subtotal - promo.amount : 0;
    return {
      subtotal: view.subtotal,
      discount,
      shippingCost: delivery.amount,
      total: view.subtotal - discount + delivery.amount,
    };
  });
}

export async function beginCheckout(payload: Payload, user: User, token: string, raw: unknown) {
  if (!isEnabled('shop') || !isEnabled('shopCheckout') || env.PAYMENTS_MODE !== 'test')
    throw new ShopError('disabled', 404);
  const parsed = shopCheckoutSchema.safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  const input = parsed.data;
  const order = await shopTransaction(payload, user, token, async (req, db) => {
    const cart = await loadCart(req, db, token, input.currency, input.locale);
    if (cart.currency !== input.currency) throw new ShopError('currencyLocked', 409);
    const existing = (
      await payload.find({
        collection: 'orders',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: {
          cart: { equals: cart.id },
          status: { equals: 'pending' },
          reservationExpiresAt: { greater_than: new Date().toISOString() },
        },
      })
    ).docs[0];
    if (existing) return existing;
    if (!cart.items?.length) throw new ShopError('validation');
    const productsBeforeLock = await cartProducts(req, cart, input.locale);
    await lockProducts(
      db,
      productsBeforeLock.map((product) => product.id),
    );
    const products = await cartProducts(req, cart, input.locale);
    const level = await getLevel(req);
    const view = cartView(cart, products, level);
    if (view.items.some((item) => item.priceChanged) && !input.acceptPriceChanges)
      throw new ShopError('priceChanged', 409);
    const delivery = deliveryProviders
      .find((provider) => provider.id === input.shippingMethod)
      ?.quote(cart.currency, input.address);
    if (!delivery?.available) throw new ShopError('shipping', 409);
    for (const product of products) {
      if (!productIsAvailable(product, level)) throw new ShopError('missing', 404);
      if (dropOpensAt(product, level > 0) > Date.now()) throw new ShopError('drop', 409);
      const skus = product.variants.map((variant) => variant.sku);
      const used = await db.execute(
        sql`SELECT coalesce(sum(i.qty),0)::text AS qty FROM orders_items i JOIN orders o ON o.id=i._parent_id WHERE o.user_id=${user.id} AND i.sku IN (${sql.join(
          skus.map((sku) => sql`${sku}`),
          sql`, `,
        )}) AND (o.status IN ('paid','packing','packed','shipped','completed','delivered') OR (o.status='pending' AND o.reservation_expires_at>now()))`,
      );
      const quantity = z
        .object({ qty: z.coerce.number().int().nonnegative() })
        .parse(used.rows[0]).qty;
      const added = view.items
        .filter((item) => item.productId === product.id)
        .reduce((total, item) => total + item.qty, 0);
      if (quantity + added > (product.maxPerPerson ?? 5)) throw new ShopError('quantity', 409);
    }
    for (const item of [...view.items].sort((a, b) => a.sku.localeCompare(b.sku))) {
      if (item.qty > item.maxQty) throw new ShopError('quantity', 409);
      await db.execute(
        sql`SELECT id FROM products_variants WHERE sku=${item.sku} AND _parent_id=${item.productId} FOR UPDATE`,
      );
      const reserved = await db.execute(
        sql`UPDATE products_variants SET reserved=reserved+${item.qty} WHERE sku=${item.sku} AND _parent_id=${item.productId} AND stock-reserved>=${item.qty} RETURNING id`,
      );
      if (reserved.rows.length !== 1) throw new ShopError('stock', 409);
    }
    const promo = input.promoCode
      ? await reservePromo(req, db, input.promoCode, view.subtotal, cart.currency)
      : null;
    const subtotal = view.subtotal;
    const discount = promo ? subtotal - promo.amount : 0;
    const total = subtotal - discount + delivery.amount;
    if (!Number.isSafeInteger(total)) throw new ShopError('validation');
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
    const created = await payload.create({
      collection: 'orders',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        user: user.id,
        cart: cart.id,
        number: `GW-${randomUUID().slice(0, 8).toUpperCase()}`,
        status: 'pending',
        locale: input.locale,
        contact: input.contact,
        currency: cart.currency,
        subtotal,
        discount,
        shippingCost: delivery.amount,
        total,
        shippingMethod: input.shippingMethod,
        address: input.address,
        ...(promo ? { promo: promo.promoId } : {}),
        reservationExpiresAt: expiresAt,
        stockSettled: false,
        timeline: [{ status: 'pending', at: new Date().toISOString() }],
        items: view.items.map((item) => ({
          sku: item.sku,
          titleSnapshot: item.title,
          qty: item.qty,
          price: item.unitPrice,
        })),
      },
    });
    for (const item of view.items)
      await payload.create({
        collection: 'stockReservations',
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          order: created.id,
          cart: cart.id,
          sku: item.sku,
          qty: item.qty,
          expiresAt,
          state: 'active',
        },
      });
    return created;
  });
  const checkout = await startCheckout(payload, user, {
    kind: 'order',
    productId: order.id,
    currency: order.currency,
    locale: input.locale,
    idempotencyKey: input.idempotencyKey,
  });
  return { ...checkout, orderId: order.id };
}
