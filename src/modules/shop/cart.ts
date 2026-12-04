import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';

import { isEnabled } from '@/config/features';
import { getLevel } from '@/modules/entitlements';
import { relationId } from '@/modules/payments/transaction';

import { productIsAvailable } from './policy';
import { cartChangeSchema, ShopError } from './schema';
import { shopTransaction } from './transaction';

import type { ShopDb } from './transaction';
import type { Currency, Locale } from '@/i18n/config';
import type { Cart, Product, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export type CartView = {
  id: number;
  currency: Currency;
  items: {
    productId: number;
    slug: string;
    sku: string;
    title: string;
    qty: number;
    unitPrice: number;
    previousPrice: number | null;
    priceChanged: boolean;
    available: number;
    maxQty: number;
  }[];
  subtotal: number;
};

export async function cartProducts(req: PayloadRequest, cart: Cart, locale: Locale) {
  const ids = [...new Set((cart.items ?? []).map((item) => relationId(item.product)))];
  if (!ids.length) return [];
  const products: Product[] = [];
  for (let page = 1; ; page++) {
    const result = await req.payload.find({
      collection: 'products',
      req,
      overrideAccess: true,
      depth: 0,
      locale,
      limit: 100,
      page,
      where: { id: { in: ids } },
    });
    products.push(...result.docs);
    if (!result.hasNextPage) return products;
  }
}

export function cartView(cart: Cart, products: Product[], level: number): CartView {
  const items = (cart.items ?? []).map((item) => {
    const productId = relationId(item.product);
    const candidate = products.find((entry) => entry.id === productId);
    const product = candidate && productIsAvailable(candidate, level) ? candidate : undefined;
    const variant = product?.variants.find((entry) => entry.sku === item.sku);
    const price = product?.prices.find((entry) => entry.currency === cart.currency);
    const previousPrice = item.unitPrice ?? null;
    const unitPrice = price
      ? level > 0 && price.vipAmount != null
        ? price.vipAmount
        : price.amount
      : (previousPrice ?? 0);
    return {
      productId,
      slug: product?.slug ?? '',
      sku: item.sku,
      title: product?.title ?? item.sku,
      qty: item.qty,
      unitPrice,
      previousPrice,
      priceChanged: previousPrice !== null && previousPrice !== unitPrice,
      available:
        product && productIsAvailable(product, level) && price
          ? Math.max(0, (variant?.stock ?? 0) - (variant?.reserved ?? 0))
          : 0,
      maxQty: Math.min(99, variant?.maxPerOrder ?? 5, product?.maxPerPerson ?? 5),
    };
  });
  const subtotal = items.reduce(
    (total, item) => total + BigInt(item.unitPrice) * BigInt(item.qty),
    0n,
  );
  if (subtotal > BigInt(Number.MAX_SAFE_INTEGER)) throw new ShopError('validation');
  return { id: cart.id, currency: cart.currency, items, subtotal: Number(subtotal) };
}

export async function loadCart(
  req: PayloadRequest,
  db: ShopDb,
  token: string,
  currency: Currency,
  locale: Locale,
) {
  const user = req.user;
  const guest = (
    await req.payload.find({
      collection: 'carts',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { token: { equals: token }, user: { exists: false } },
    })
  ).docs[0];
  let cart = user
    ? (
        await req.payload.find({
          collection: 'carts',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          sort: '-id',
          where: { user: { equals: user.id } },
        })
      ).docs[0]
    : guest;
  if (cart) {
    await db.execute(sql`SELECT id FROM carts WHERE id=${cart.id} FOR UPDATE`);
    cart = await req.payload.findByID({
      collection: 'carts',
      id: cart.id,
      req,
      overrideAccess: true,
      depth: 0,
    });
  }
  if (user && guest && cart?.id !== guest.id) {
    if (!cart) {
      cart = await req.payload.update({
        collection: 'carts',
        id: guest.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: { user: user.id, token: randomUUID().replaceAll('-', '') },
      });
    } else {
      const merged = [...(cart.items ?? [])];
      for (const item of guest.items ?? []) {
        const current = merged.find(
          (entry) =>
            entry.sku === item.sku && relationId(entry.product) === relationId(item.product),
        );
        if (current) current.qty += item.qty;
        else
          merged.push({
            ...item,
            id: undefined,
            unitPrice: guest.currency === cart.currency ? item.unitPrice : undefined,
          });
      }
      const candidate = { ...cart, items: merged };
      const view = cartView(
        candidate,
        await cartProducts(req, candidate, locale),
        await getLevel(req),
      );
      cart = await req.payload.update({
        collection: 'carts',
        id: cart.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          items: view.items.map((item) => ({
            product: item.productId,
            sku: item.sku,
            qty: Math.min(item.qty, item.maxQty),
            unitPrice:
              merged.find(
                (entry) => entry.sku === item.sku && relationId(entry.product) === item.productId,
              )?.unitPrice ?? item.unitPrice,
          })),
        },
      });
      await req.payload.update({
        collection: 'carts',
        id: guest.id,
        req,
        overrideAccess: true,
        depth: 0,
        data: { items: [] },
      });
    }
  }
  if (!cart)
    cart = await req.payload.create({
      collection: 'carts',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        token: user ? randomUUID().replaceAll('-', '') : token,
        currency,
        ...(user ? { user: user.id } : {}),
        items: [],
      },
    });
  return cart;
}

export async function getCart(
  payload: Payload,
  user: User | null,
  token: string,
  currency: Currency = 'EUR',
  locale: Locale = 'ru',
) {
  if (!isEnabled('shop') || !isEnabled('shopCheckout')) throw new ShopError('disabled', 404);
  if (!token && !user) return { id: 0, currency, items: [], subtotal: 0 } satisfies CartView;
  return shopTransaction(
    payload,
    user,
    token || randomUUID().replaceAll('-', ''),
    async (req, db) => {
      const existing = await req.payload.find({
        collection: 'carts',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        select: { currency: true },
        where: user
          ? {
              or: [
                { user: { equals: user.id } },
                { token: { equals: token }, user: { exists: false } },
              ],
            }
          : { token: { equals: token }, user: { exists: false } },
      });
      if (!existing.totalDocs)
        return { id: 0, currency, items: [], subtotal: 0 } satisfies CartView;
      const cart = await loadCart(req, db, token, currency, locale);
      return cartView(cart, await cartProducts(req, cart, locale), await getLevel(req));
    },
  );
}

export async function changeCart(payload: Payload, user: User | null, token: string, raw: unknown) {
  if (!isEnabled('shop') || !isEnabled('shopCheckout')) throw new ShopError('disabled', 404);
  const parsed = cartChangeSchema.safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  const input = parsed.data;
  return shopTransaction(payload, user, token, async (req, db) => {
    let cart = await loadCart(req, db, token, input.currency, input.locale);
    const existingCartItem = cart.items?.find(
      (item) => item.sku === input.sku && relationId(item.product) === input.productId,
    );
    if (input.operation === 'add') input.qty += existingCartItem?.qty ?? 0;
    if ((cart.items?.length ?? 0) && cart.currency !== input.currency)
      throw new ShopError('currencyLocked', 409);
    const pending = await req.payload.count({
      collection: 'orders',
      req,
      overrideAccess: true,
      where: {
        cart: { equals: cart.id },
        status: { equals: 'pending' },
        reservationExpiresAt: { greater_than: new Date().toISOString() },
      },
    });
    if (pending.totalDocs) throw new ShopError('conflict', 409);
    const items = (cart.items ?? []).filter(
      (item) => item.sku !== input.sku || relationId(item.product) !== input.productId,
    );
    if (input.qty) {
      if (items.length >= 100 && !existingCartItem) throw new ShopError('quantity');
      const product = await req.payload.findByID({
        collection: 'products',
        id: input.productId,
        req,
        overrideAccess: true,
        depth: 0,
        locale: input.locale,
      });
      const level = await getLevel(req);
      if (!productIsAvailable(product, level)) throw new ShopError('missing', 404);
      const variant = product.variants.find((entry) => entry.sku === input.sku);
      const price = product.prices.find((entry) => entry.currency === input.currency);
      if (!variant || !price) throw new ShopError('missing', 404);
      if (input.qty > Math.min(variant.maxPerOrder ?? 5, product.maxPerPerson ?? 5))
        throw new ShopError('quantity');
      if (input.qty > variant.stock - variant.reserved) throw new ShopError('stock', 409);
      items.push({
        product: product.id,
        sku: input.sku,
        qty: input.qty,
        unitPrice: level > 0 && price.vipAmount != null ? price.vipAmount : price.amount,
      });
    }
    cart = await req.payload.update({
      collection: 'carts',
      id: cart.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { currency: input.currency, items },
    });
    return cartView(cart, await cartProducts(req, cart, input.locale), await getLevel(req));
  });
}

export async function mergeGuestCart(payload: Payload, user: User, token: string) {
  return shopTransaction(payload, user, token, async (req, db) => {
    await loadCart(req, db, token, user.currency ?? 'EUR', user.locale);
  });
}
