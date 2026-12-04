import { randomBytes, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: async () => ({ allowed: true }) }));

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { startCheckout } from '@/modules/payments/checkout';
import { processPaymentEvent } from '@/modules/payments/processing';
import { simulatePayment } from '@/modules/payments/service';
import { changeCart, getCart } from '@/modules/shop/cart';
import { beginCheckout, quoteCheckout } from '@/modules/shop/checkout';
import { handleShopPost } from '@/modules/shop/http';
import { releaseExpiredReservations } from '@/modules/shop/inventory';
import { cancelOrder, updateOrderStatus } from '@/modules/shop/orders';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { Product, User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const users: User[] = [];
const products: number[] = [];
const promos: number[] = [];
const tokens: string[] = [];
const run = Date.now();
let category = 0;
let sequence = 0;
let plan = 0;
const originalFlag = features.shopCheckout;
const token = () => {
  const value = randomBytes(32).toString('base64url');
  tokens.push(value);
  return value;
};
const sqlList = (ids: number[]) =>
  sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
async function actor() {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: { ...userFactory('ru', (run + sequence++) % 1_000_000_000), currency: 'EUR' },
  });
  users.push(user);
  return user;
}
async function product(extra: Partial<Product> = {}) {
  const sku = `shop-${run}-${sequence++}`;
  const row = await payload.create({
    collection: 'products',
    overrideAccess: true,
    locale: 'ru',
    context: { shopMutation: true },
    data: {
      category,
      title: 'Вещь из тестового дропа',
      slug: sku,
      singleLanguage: true,
      isActive: true,
      _status: 'published',
      maxPerPerson: 5,
      prices: [
        { currency: 'EUR', amount: 1500, vipAmount: 1200 },
        { currency: 'UAH', amount: 50000 },
      ],
      variants: [{ sku, stock: 5, reserved: 0, maxPerOrder: 5 }],
      ...extra,
    },
  });
  products.push(row.id);
  return row;
}
function add(row: Product, qty = 1, currency: 'EUR' | 'UAH' = 'EUR') {
  return { productId: row.id, sku: row.variants[0]?.sku, qty, currency, locale: 'ru' };
}
function checkout(extra: Record<string, unknown> = {}) {
  return {
    currency: 'EUR',
    locale: 'ru',
    idempotencyKey: randomUUID(),
    contact: { name: 'Тестовый участник', email: 'shop@example.invalid' },
    shippingMethod: 'pickup',
    consent: true,
    ...extra,
  };
}
async function currentProduct(id: number) {
  return payload.findByID({ collection: 'products', id, overrideAccess: true, depth: 0 });
}

beforeAll(async () => {
  payload = await getPayloadClient();
  Reflect.set(features, 'shopCheckout', true);
  category = (
    await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      data: { title: `Тестовая коллекция ${run}`, slug: `shop-test-${run}` },
    })
  ).id;
}, 60_000);

afterAll(async () => {
  Reflect.set(features, 'shopCheckout', originalFlag);
  if (!payload) return;
  if (users.length) {
    const ids = sqlList(users.map((user) => user.id));
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE input->>'notificationId' IN (SELECT id::text FROM notifications WHERE user_id IN (${ids})) OR input->>'paymentId' IN (SELECT id::text FROM payments WHERE user_id IN (${ids})) OR input->>'eventId' IN (SELECT id::text FROM webhook_events WHERE normalized_event->>'paymentId' IN (SELECT id::text FROM payments WHERE user_id IN (${ids})))`,
    );
    await payload.db.drizzle.execute(
      sql`DELETE FROM webhook_events WHERE normalized_event->>'paymentId' IN (SELECT id::text FROM payments WHERE user_id IN (${ids}))`,
    );
    await payload.db.drizzle.execute(sql`DELETE FROM notifications WHERE user_id IN (${ids})`);
    await payload.db.drizzle.execute(sql`DELETE FROM payments WHERE user_id IN (${ids})`);
    await payload.db.drizzle.execute(
      sql`DELETE FROM stock_reservations WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (${ids}))`,
    );
    await payload.db.drizzle.execute(sql`DELETE FROM orders WHERE user_id IN (${ids})`);
    await payload.db.drizzle.execute(
      sql`DELETE FROM stock_reservations WHERE cart_id IN (SELECT id FROM carts WHERE user_id IN (${ids}))`,
    );
    await payload.db.drizzle.execute(sql`DELETE FROM carts WHERE user_id IN (${ids})`);
    await payload.db.drizzle.execute(sql`DELETE FROM subscriptions WHERE user_id IN (${ids})`);
    await payload.db.drizzle.execute(sql`DELETE FROM users WHERE id IN (${ids})`);
  }
  if (tokens.length)
    await payload.db.drizzle.execute(
      sql`DELETE FROM carts WHERE token IN (${sql.join(
        tokens.map((value) => sql`${value}`),
        sql`, `,
      )})`,
    );
  for (const id of products)
    await payload.delete({ collection: 'products', id, overrideAccess: true });
  for (const id of promos)
    await payload.delete({ collection: 'promoCodes', id, overrideAccess: true });
  if (plan) await payload.delete({ collection: 'plans', id: plan, overrideAccess: true });
  if (category)
    await payload.delete({ collection: 'productCategories', id: category, overrideAccess: true });
  await payload.destroy();
}, 60_000);

describe('shop inventory and carts', () => {
  it('does not create carts on GET for a fresh guest token or a member without a cart', async () => {
    const user = await actor();
    const guest = token();
    expect(await getCart(payload, null, guest)).toMatchObject({ id: 0, items: [] });
    expect(await getCart(payload, user, guest)).toMatchObject({ id: 0, items: [] });
    expect(
      (
        await payload.count({
          collection: 'carts',
          overrideAccess: true,
          where: { or: [{ token: { equals: guest } }, { user: { equals: user.id } }] },
        })
      ).totalDocs,
    ).toBe(0);
  });
  it('20 parallel checkout requests reserve exactly 5 units, then FakeProvider sells exactly 5', async () => {
    const row = await product();
    const buyers: { user: User; token: string; cookie: string }[] = [];
    for (let index = 0; index < 20; index++) {
      const user = await actor();
      const session = await issueSession(payload, user, false, new Headers());
      const buyer = { user, token: token(), cookie: session.cookie.split(';')[0] ?? '' };
      await changeCart(payload, buyer.user, buyer.token, add(row));
      buyers.push(buyer);
    }
    const result = await Promise.all(
      buyers.map((buyer) =>
        handleShopPost(
          new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/shop/checkout`, {
            method: 'POST',
            headers: {
              origin: env.NEXT_PUBLIC_SITE_URL,
              cookie: `${buyer.cookie}; greywiese-cart=${buyer.token}`,
              'content-type': 'application/json',
            },
            body: JSON.stringify(checkout()),
          }),
          'checkout',
        ),
      ),
    );
    const sold = [];
    for (const [index, response] of result.entries()) {
      if (response.status === 200)
        sold.push({
          checkout: z
            .object({ paymentId: z.number(), orderId: z.number() })
            .parse(await response.json()),
          buyer: buyers[index],
        });
      else
        expect({ status: response.status, body: await response.json() }).toMatchObject({
          status: 409,
          body: { error: 'stock' },
        });
    }
    expect(sold).toHaveLength(5);
    expect(result.filter((entry) => entry.status === 409)).toHaveLength(15);
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ stock: 5, reserved: 5 });
    for (const sale of sold) {
      if (!sale.buyer) throw new Error('Missing buyer');
      await simulatePayment(payload, sale.buyer.user, {
        paymentId: sale.checkout.paymentId,
        status: 'succeeded',
      });
      await simulatePayment(payload, sale.buyer.user, {
        paymentId: sale.checkout.paymentId,
        status: 'succeeded',
        eventId: 'replay',
      });
    }
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ stock: 0, reserved: 0 });
  }, 120_000);

  it('merges a guest cart on login, locks its currency and applies an atomic promo', async () => {
    const user = await actor();
    const row = await product();
    const guest = token();
    await changeCart(payload, null, guest, add(row, 2));
    await issueSession(payload, user, false, new Headers({ cookie: `greywiese-cart=${guest}` }));
    expect((await getCart(payload, user, guest)).items[0]?.qty).toBe(2);
    expect((await getCart(payload, null, guest)).items).toEqual([]);
    await expect(changeCart(payload, user, guest, add(row, 1, 'UAH'))).rejects.toMatchObject({
      code: 'currencyLocked',
    });
    const promo = await payload.create({
      collection: 'promoCodes',
      overrideAccess: true,
      data: { code: `SHOP-${run}`, type: 'percent', value: 10, maxUses: 1 },
    });
    promos.push(promo.id);
    expect(
      await quoteCheckout(payload, user, guest, {
        currency: 'EUR',
        locale: 'ru',
        promoCode: promo.code,
      }),
    ).toMatchObject({ subtotal: 3000, discount: 300, total: 2700 });
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(0);
    const sale = await beginCheckout(payload, user, guest, checkout({ promoCode: promo.code }));
    const order = await payload.findByID({
      collection: 'orders',
      id: sale.orderId,
      overrideAccess: true,
    });
    expect(order).toMatchObject({ subtotal: 3000, discount: 300, total: 2700 });
    await cancelOrder(payload, user, { orderId: order.id });
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(0);
    expect((await currentProduct(row.id)).variants[0]?.reserved).toBe(0);
  });

  it('reports price changes and keeps the accepted checkout snapshot', async () => {
    const user = await actor();
    const row = await product();
    const guest = token();
    await changeCart(payload, user, guest, add(row));
    await payload.update({
      collection: 'products',
      id: row.id,
      overrideAccess: true,
      data: { prices: [{ currency: 'EUR', amount: 1700 }] },
    });
    expect((await getCart(payload, user, guest)).items[0]).toMatchObject({
      priceChanged: true,
      unitPrice: 1700,
      previousPrice: 1500,
    });
    await expect(beginCheckout(payload, user, guest, checkout())).rejects.toMatchObject({
      code: 'priceChanged',
    });
    const sale = await beginCheckout(payload, user, guest, checkout({ acceptPriceChanges: true }));
    expect(
      (await payload.findByID({ collection: 'payments', id: sale.paymentId, overrideAccess: true }))
        .amount,
    ).toBe(1700);
  });

  it('merges into an existing cart in its locked currency and caps the combined quantity', async () => {
    const user = await actor();
    const row = await product();
    const member = token();
    const guest = token();
    await changeCart(payload, user, member, add(row, 4));
    await changeCart(payload, null, guest, add(row, 3, 'UAH'));
    await payload.update({
      collection: 'products',
      id: row.id,
      overrideAccess: true,
      data: {
        prices: [
          { currency: 'EUR', amount: 1700 },
          { currency: 'UAH', amount: 50000 },
        ],
      },
    });
    const cart = await getCart(payload, user, guest);
    expect(cart.currency).toBe('EUR');
    expect(cart.items[0]).toMatchObject({
      qty: 5,
      unitPrice: 1700,
      previousPrice: 1500,
      priceChanged: true,
    });
    expect((await getCart(payload, null, guest)).items).toEqual([]);
  });

  it('preserves every line when merging exceeds 100 distinct variants', async () => {
    const user = await actor();
    const row = await product();
    const guest = token();
    const member = await payload.create({
      collection: 'carts',
      overrideAccess: true,
      data: {
        user: user.id,
        token: token(),
        currency: 'EUR',
        items: Array.from({ length: 100 }, (_, index) => ({
          product: row.id,
          sku: `overflow-${run}-${index}`,
          qty: 1,
          unitPrice: 1500,
        })),
      },
    });
    const guestCart = await changeCart(payload, null, guest, add(row));
    expect((await getCart(payload, user, guest)).items).toHaveLength(101);
    expect(
      (await payload.findByID({ collection: 'carts', id: member.id, overrideAccess: true })).items,
    ).toHaveLength(101);
    expect(
      (await payload.findByID({ collection: 'carts', id: guestCart.id, overrideAccess: true }))
        .items,
    ).toHaveLength(0);
  });

  it('rolls back failed promo stock reservations and releases a failed payment promo exactly once', async () => {
    const user = await actor();
    const row = await product();
    const guest = token();
    await changeCart(payload, user, guest, add(row));
    await expect(
      beginCheckout(payload, user, guest, checkout({ promoCode: 'NOT-A-CODE' })),
    ).rejects.toMatchObject({ code: 'promo' });
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ reserved: 0 });
    const promo = await payload.create({
      collection: 'promoCodes',
      overrideAccess: true,
      data: { code: `SHOP-FAIL-${run}`, type: 'amount', currency: 'EUR', value: 100, maxUses: 1 },
    });
    promos.push(promo.id);
    const sale = await beginCheckout(payload, user, guest, checkout({ promoCode: promo.code }));
    expect(
      (await payload.findByID({ collection: 'payments', id: sale.paymentId, overrideAccess: true }))
        .amount,
    ).toBe(1400);
    await simulatePayment(payload, user, { paymentId: sale.paymentId, status: 'failed' });
    await simulatePayment(payload, user, {
      paymentId: sale.paymentId,
      status: 'failed',
      eventId: 'again',
    });
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(0);
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ reserved: 0, stock: 5 });
  });

  it('lets a paid VIP buy in the early window while a fan waits, and enforces the person limit', async () => {
    const fan = await actor();
    const vip = await actor();
    plan = (
      await payload.create({
        collection: 'plans',
        overrideAccess: true,
        data: {
          code: `shop-vip-${run}`,
          name: 'Тестовый клуб',
          level: 1,
          isActive: true,
          prices: [{ currency: 'EUR', interval: 'month', amount: 199 }],
        },
      })
    ).id;
    await payload.create({
      collection: 'subscriptions',
      overrideAccess: true,
      context: { paymentsMutation: true },
      data: {
        user: vip.id,
        plan,
        provider: 'fake',
        status: 'active',
        currency: 'EUR',
        amount: 199,
        interval: 'month',
        currentPeriodStart: new Date(Date.now() - 60_000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    const row = await product({
      isDrop: true,
      dropAt: new Date(Date.now() + 20 * 60_000).toISOString(),
      vipEarlyAccessMinutes: 30,
      maxPerPerson: 1,
    });
    const fanToken = token();
    const vipToken = token();
    await changeCart(payload, fan, fanToken, add(row));
    await changeCart(payload, vip, vipToken, add(row));
    await expect(beginCheckout(payload, fan, fanToken, checkout())).rejects.toMatchObject({
      code: 'drop',
    });
    const sale = await beginCheckout(payload, vip, vipToken, checkout());
    expect(
      (await payload.findByID({ collection: 'payments', id: sale.paymentId, overrideAccess: true }))
        .amount,
    ).toBe(1200);
    await simulatePayment(payload, vip, { paymentId: sale.paymentId, status: 'succeeded' });
    await changeCart(payload, vip, vipToken, add(row));
    await expect(beginCheckout(payload, vip, vipToken, checkout())).rejects.toMatchObject({
      code: 'quantity',
    });
  });

  it('expires reservations once and refunds a late capture without selling released stock', async () => {
    const user = await actor();
    const row = await product();
    const guest = token();
    await changeCart(payload, user, guest, add(row));
    const sale = await beginCheckout(payload, user, guest, checkout());
    await payload.update({
      collection: 'orders',
      id: sale.orderId,
      overrideAccess: true,
      context: { shopMutation: true },
      data: { reservationExpiresAt: new Date(Date.now() - 1000).toISOString() },
    });
    await releaseExpiredReservations(payload);
    await releaseExpiredReservations(payload);
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ stock: 5, reserved: 0 });
    await simulatePayment(payload, user, { paymentId: sale.paymentId, status: 'succeeded' });
    const order = await payload.findByID({
      collection: 'orders',
      id: sale.orderId,
      overrideAccess: true,
    });
    expect(order.status).toBe('canceled');
    expect((await currentProduct(row.id)).variants[0]).toMatchObject({ stock: 5, reserved: 0 });
    const jobs = await payload.find({
      collection: 'payload-jobs',
      overrideAccess: true,
      limit: 100,
      where: { taskSlug: { equals: 'payment-refund' } },
    });
    const job = jobs.docs.find(
      (entry) =>
        entry.input &&
        typeof entry.input === 'object' &&
        'paymentId' in entry.input &&
        entry.input.paymentId === sale.paymentId,
    );
    expect(job).toBeDefined();
    if (job) await payload.jobs.runByID({ id: job.id, overrideAccess: true });
    const events = await payload.find({
      collection: 'webhookEvents',
      overrideAccess: true,
      limit: 10,
      where: { 'normalizedEvent.paymentId': { equals: sale.paymentId } },
    });
    for (const event of events.docs) await processPaymentEvent(payload, event.id);
    expect(
      (await payload.findByID({ collection: 'payments', id: sale.paymentId, overrideAccess: true }))
        .status,
    ).toBe('refunded');
  });

  it('enforces order ownership and prevents cancellation after packing', async () => {
    const user = await actor();
    const other = await actor();
    const row = await product();
    const guest = token();
    await changeCart(payload, user, guest, add(row));
    const sale = await beginCheckout(payload, user, guest, checkout());
    await expect(cancelOrder(payload, other, { orderId: sale.orderId })).rejects.toThrow();
    await simulatePayment(payload, user, { paymentId: sale.paymentId, status: 'succeeded' });
    await expect(
      updateOrderStatus(payload, user, { orderId: sale.orderId, status: 'packed' }),
    ).rejects.toMatchObject({ code: 'missing' });
    const artist = await payload.update({
      collection: 'users',
      id: other.id,
      overrideAccess: true,
      context: { authInternal: true },
      data: { roles: ['artist'] },
    });
    await updateOrderStatus(payload, artist, { orderId: sale.orderId, status: 'packed' });
    await expect(cancelOrder(payload, user, { orderId: sale.orderId })).rejects.toMatchObject({
      code: 'conflict',
    });
  });

  it('showcase gates every cart and both checkout entry points', async () => {
    const user = await actor();
    Reflect.set(features, 'shopCheckout', false);
    try {
      await expect(getCart(payload, user, token())).rejects.toMatchObject({ status: 404 });
      await expect(
        changeCart(payload, user, token(), { productId: 1, sku: 'x', qty: 1, currency: 'EUR' }),
      ).rejects.toMatchObject({ status: 404 });
      await expect(beginCheckout(payload, user, token(), checkout())).rejects.toMatchObject({
        status: 404,
      });
      await expect(
        startCheckout(payload, user, {
          kind: 'order',
          productId: 1,
          currency: 'EUR',
          locale: 'ru',
          idempotencyKey: randomUUID(),
        }),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      Reflect.set(features, 'shopCheckout', true);
    }
  });
});
