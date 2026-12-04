import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { deliverNotification } from '@/modules/notifications/delivery';
import { collectShopInterest } from '@/modules/shop/interests';
import {
  deliverShopInterest,
  deliverShopOrderMessage,
  queueDueShopInterests,
} from '@/modules/shop/notifications';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { Order, Product, User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
const run = Date.now();
const users: User[] = [];
const orders: number[] = [];
const products: number[] = [];
let category = 0;
let plan = 0;
let sequence = 0;
let buyer: User;
let artist: User;
const originalFlag = features.shopCheckout;
const originalTelegramToken = env.TELEGRAM_BOT_TOKEN;
async function actor(
  locale: 'ru' | 'uk' = 'ru',
  role: 'fan' | 'artist' = 'fan',
  telegramId?: string,
) {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: { ...userFactory(locale, (run + sequence++) % 1_000_000_000, role), telegramId },
  });
  users.push(user);
  if (telegramId)
    await payload.create({
      collection: 'telegramLinks',
      overrideAccess: true,
      data: {
        user: user.id,
        chatId: telegramId,
        linkedAt: new Date().toISOString(),
        enabled: true,
      },
    });
  return user;
}
async function signedHeaders(user: User) {
  const session = await issueSession(payload, user, false, new Headers());
  return new Headers({
    cookie: session.cookie.split(';')[0] ?? '',
    origin: env.NEXT_PUBLIC_SITE_URL,
  });
}
async function makeProduct(extra: Partial<Product> = {}) {
  const key = `shop-notify-${run}-${sequence++}`;
  const product = await payload.create({
    collection: 'products',
    overrideAccess: true,
    locale: 'ru',
    data: {
      category,
      title: 'Річ на згадку',
      slug: key,
      singleLanguage: true,
      _status: 'published',
      isActive: true,
      prices: [{ currency: 'EUR', amount: 1500 }],
      variants: [{ sku: key, stock: 2, reserved: 0 }],
      ...extra,
    },
  });
  products.push(product.id);
  return product;
}
async function makeOrder() {
  const order = await payload.create({
    collection: 'orders',
    overrideAccess: true,
    data: {
      user: buyer.id,
      number: `SHOP-NOTIFY-${randomUUID()}`,
      status: 'pending',
      currency: 'EUR',
      subtotal: 1500,
      discount: 0,
      shippingCost: 0,
      total: 1500,
      shippingMethod: 'pickup',
      items: [{ sku: 'notification-fixture', titleSnapshot: 'Річ на згадку', price: 1500, qty: 1 }],
    },
  });
  orders.push(order.id);
  return order;
}
async function status(order: Order, next: Order['status'], trackingNumber?: string) {
  return payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    context: { shopMutation: true },
    data: { status: next, ...(trackingNumber ? { trackingNumber } : {}) },
  });
}
async function notice(orderId: number, userId: number, state: string, artistNotice = false) {
  const result = await payload.find({
    collection: 'notifications',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { dedupeKey: { equals: `shop:${orderId}:${state}:${userId}:${artistNotice}` } },
  });
  const row = result.docs[0];
  if (!row) throw new Error('Missing notification fixture');
  return row;
}
async function interest(productId: number, userId: number) {
  const result = await payload.find({
    collection: 'shopInterests',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    where: { product: { equals: productId }, user: { equals: userId } },
  });
  const row = result.docs[0];
  if (!row) throw new Error('Missing interest fixture');
  return row;
}
async function deliverInterestAndNotice(interestId: number) {
  await deliverShopInterest(payload, interestId);
  const messages = await payload.find({
    collection: 'notifications',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    where: { type: { equals: 'merchReminder' } },
  });
  for (const message of messages.docs) {
    const data = message.payload;
    if (data && typeof data === 'object' && Reflect.get(data, 'interestId') === interestId)
      await deliverNotification(payload, message.id);
  }
}
const optin = (productId: number, user: User, channel: 'email' | 'telegram' = 'email') => ({
  productId,
  channel,
  ...(channel === 'email' ? { email: user.email } : {}),
  locale: user.locale,
  consent: true,
});
beforeAll(async () => {
  payload = await getPayloadClient();
  Reflect.set(features, 'shopCheckout', true);
  buyer = await actor('uk');
  artist = await actor('ru', 'artist');
  category = (
    await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Приклад',
        slug: `shop-notify-category-${run}`,
        singleLanguage: true,
        _status: 'published',
      },
    })
  ).id;
}, 30000);
afterEach(() => {
  vi.restoreAllMocks();
  env.TELEGRAM_BOT_TOKEN = originalTelegramToken;
  Reflect.set(features, 'shopCheckout', true);
});
afterAll(async () => {
  Reflect.set(features, 'shopCheckout', originalFlag);
  env.TELEGRAM_BOT_TOKEN = originalTelegramToken;
  if (!payload) return;
  try {
    const userIds = sql.join(
      users.map((u) => sql`${u.id}`),
      sql`, `,
    );
    await payload.db.drizzle.execute(
      sql`DELETE FROM notification_deliveries WHERE user_id IN (${userIds}) OR notification_id IN (SELECT id FROM notifications WHERE payload->>'orderId' IN (${sql.join(
        orders.map((id) => sql`${String(id)}`),
        sql`, `,
      )}))`,
    );
    if (orders.length) {
      const orderIds = sql.join(
        orders.map((id) => sql`${id}`),
        sql`, `,
      );
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE task_slug='notification-deliver' AND input->>'notificationId' IN (SELECT id::text FROM notifications WHERE payload->>'orderId' IN (${sql.join(
          orders.map((id) => sql`${String(id)}`),
          sql`, `,
        )}))`,
      );
      await payload.db.drizzle.execute(
        sql`DELETE FROM notifications WHERE payload->>'orderId' IN (${sql.join(
          orders.map((id) => sql`${String(id)}`),
          sql`, `,
        )}) AND type='order'`,
      );
      await payload.db.drizzle.execute(sql`DELETE FROM orders WHERE id IN (${orderIds})`);
    }
    if (products.length) {
      const productIds = sql.join(
        products.map((id) => sql`${id}`),
        sql`, `,
      );
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE task_slug='shop-interest-message' AND input->>'interestId' IN (SELECT id::text FROM shop_interests WHERE product_id IN (${productIds}))`,
      );
      await payload.db.drizzle.execute(
        sql`DELETE FROM shop_interests WHERE product_id IN (${productIds})`,
      );
      for (const id of products)
        await payload.delete({ collection: 'products', id, overrideAccess: true });
    }
    await payload.db.drizzle.execute(sql`DELETE FROM subscriptions WHERE user_id IN (${userIds})`);
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE task_slug='notification-deliver' AND input->>'notificationId' IN (SELECT id::text FROM notifications WHERE user_id IN (${userIds}))`,
    );
    await payload.db.drizzle.execute(sql`DELETE FROM notifications WHERE user_id IN (${userIds})`);
    await payload.db.drizzle.execute(
      sql`DELETE FROM notification_prefs WHERE user_id IN (${userIds})`,
    );
    await payload.db.drizzle.execute(
      sql`DELETE FROM auth_audit_logs WHERE user_id IN (${userIds})`,
    );
    await payload.db.drizzle.execute(sql`DELETE FROM telegram_links WHERE user_id IN (${userIds})`);
    await payload.db.drizzle.execute(sql`DELETE FROM users WHERE id IN (${userIds})`);
    if (plan) await payload.delete({ collection: 'plans', id: plan, overrideAccess: true });
    if (category)
      await payload.delete({ collection: 'productCategories', id: category, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
}, 30000);

describe('shop outbound notification integrity on PostgreSQL', () => {
  it('queues status changes transactionally for buyer and paid-order artist, and concurrent replay sends each once', async () => {
    const order = await makeOrder();
    expect((await notice(order.id, buyer.id, 'pending')).payload).toMatchObject({
      artist: false,
      status: 'pending',
    });
    await status(order, 'paid');
    await status(order, 'paid');
    const buyerNotice = await notice(order.id, buyer.id, 'paid');
    const artistNotice = await notice(order.id, artist.id, 'paid', true);
    const jobs = await payload.db.drizzle.execute(
      sql`SELECT count(*)::int AS count FROM payload_jobs WHERE task_slug='notification-deliver' AND input->>'notificationId'=${String(buyerNotice.id)}`,
    );
    expect(jobs.rows[0]?.count).toBe(1);
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await Promise.all([
      deliverShopOrderMessage(payload, buyerNotice.id),
      deliverShopOrderMessage(payload, buyerNotice.id),
    ]);
    await deliverShopOrderMessage(payload, artistNotice.id);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: buyer.email,
      subject: expect.stringContaining('замовлення'),
    });
    expect(send.mock.calls[1]?.[0]).toMatchObject({
      to: artist.email,
      subject: expect.stringContaining('Оплачен заказ'),
    });
  });
  it('honors disabled order email, skips obsolete updates, and includes tracking in the current shipment message', async () => {
    const order = await makeOrder();
    await status(order, 'paid');
    const prefs = await payload.create({
      collection: 'notificationPrefs',
      overrideAccess: true,
      data: { user: buyer.id, type: 'order', channel: 'email', enabled: false },
    });
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await deliverShopOrderMessage(payload, (await notice(order.id, buyer.id, 'paid')).id);
    expect(send).not.toHaveBeenCalled();
    await payload.update({
      collection: 'notificationPrefs',
      id: prefs.id,
      overrideAccess: true,
      data: { enabled: true },
    });
    await status(order, 'packed');
    const packed = await notice(order.id, buyer.id, 'packed');
    await status(order, 'shipped', 'TEST-TRACK-123');
    await deliverShopOrderMessage(payload, packed.id);
    expect(send).not.toHaveBeenCalled();
    await deliverShopOrderMessage(payload, (await notice(order.id, buyer.id, 'shipped')).id);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].html).toContain('TEST-TRACK-123');
  });
  it('rechecks recipient ownership and an artist role after a notice was queued', async () => {
    const formerArtist = await actor('ru', 'artist');
    const order = await makeOrder();
    await status(order, 'paid');
    const artistNotice = await notice(order.id, formerArtist.id, 'paid', true);
    await payload.update({
      collection: 'users',
      id: formerArtist.id,
      overrideAccess: true,
      data: { roles: ['fan'] },
    });
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await deliverShopOrderMessage(payload, artistNotice.id);
    const forged = await payload.create({
      collection: 'notifications',
      overrideAccess: true,
      data: {
        user: formerArtist.id,
        type: 'order',
        payload: { orderId: order.id, status: 'paid', artist: false },
      },
    });
    await deliverShopOrderMessage(payload, forged.id);
    expect(send).not.toHaveBeenCalled();
  });
  it('delivers Telegram once to the linked account and honors its channel preference', async () => {
    const user = await actor('ru', 'fan', String((run % 1_000_000_000) * 100 + sequence++));
    const order = await payload.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        user: user.id,
        number: `SHOP-TELEGRAM-${randomUUID()}`,
        status: 'pending',
        currency: 'EUR',
        subtotal: 100,
        discount: 0,
        shippingCost: 0,
        total: 100,
        shippingMethod: 'pickup',
        items: [{ sku: 'telegram-fixture', titleSnapshot: 'Приклад', price: 100, qty: 1 }],
      },
    });
    orders.push(order.id);
    env.TELEGRAM_BOT_TOKEN = 'test-fixture-token';
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    const telegram = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ ok: true }));
    await payload.create({
      collection: 'notificationPrefs',
      overrideAccess: true,
      data: { user: user.id, type: 'order', channel: 'email', enabled: false },
    });
    const pending = await notice(order.id, user.id, 'pending');
    await deliverShopOrderMessage(payload, pending.id);
    await deliverShopOrderMessage(payload, pending.id);
    expect(send).not.toHaveBeenCalled();
    expect(telegram).toHaveBeenCalledTimes(1);
    const body = telegram.mock.calls[0]?.[1]?.body;
    expect(typeof body === 'string' ? JSON.parse(body) : undefined).toMatchObject({
      chat_id: user.telegramId,
    });
    await payload.create({
      collection: 'notificationPrefs',
      overrideAccess: true,
      data: { user: user.id, type: 'order', channel: 'telegram', enabled: false },
    });
    await status(order, 'paid');
    await deliverShopOrderMessage(payload, (await notice(order.id, user.id, 'paid')).id);
    expect(telegram).toHaveBeenCalledTimes(1);
  });
  it('stores Telegram only from a signed current account and refuses stale disconnected identities', async () => {
    const user = await actor('ru', 'fan', String((run % 1_000_000_000) * 100 + sequence++));
    const product = await makeProduct();
    const headers = await signedHeaders(user);
    await expect(
      collectShopInterest(headers, {
        ...optin(product.id, user, 'telegram'),
        telegramId: 'victim',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
    await collectShopInterest(headers, optin(product.id, user, 'telegram'));
    const row = await interest(product.id, user.id);
    expect(row.telegramId).toBe(user.telegramId);
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      data: { telegramId: null },
    });
    const send = vi.spyOn(globalThis, 'fetch');
    await deliverInterestAndNotice(row.id);
    expect(send).not.toHaveBeenCalled();
    expect(
      (await payload.findByID({ collection: 'shopInterests', id: row.id, overrideAccess: true }))
        .notifiedAt,
    ).toBeNull();
    await payload.delete({ collection: 'shopInterests', id: row.id, overrideAccess: true });
    await expect(deliverShopInterest(payload, row.id)).resolves.toBeUndefined();
  });
  it('notifies a paid VIP in the early window while a fan waits for the public drop', async () => {
    const vip = await actor();
    const fan = await actor();
    plan = (
      await payload.create({
        collection: 'plans',
        overrideAccess: true,
        data: {
          code: `notify-vip-${run}`,
          name: 'Приклад',
          isActive: true,
          level: 1,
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
        currentPeriodStart: new Date(Date.now() - 60000).toISOString(),
        currentPeriodEnd: new Date(Date.now() + 3600000).toISOString(),
      },
    });
    const product = await makeProduct({
      isDrop: true,
      dropAt: new Date(Date.now() + 20 * 60000).toISOString(),
      vipEarlyAccessMinutes: 30,
    });
    await collectShopInterest(await signedHeaders(vip), optin(product.id, vip));
    await collectShopInterest(await signedHeaders(fan), optin(product.id, fan));
    const vipInterest = await interest(product.id, vip.id);
    const fanInterest = await interest(product.id, fan.id);
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await queueDueShopInterests(payload);
    const queued = await payload.db.drizzle.execute(
      sql`SELECT input->>'interestId' AS id FROM payload_jobs WHERE task_slug='shop-interest-message' AND input->>'interestId' IN (${String(vipInterest.id)},${String(fanInterest.id)})`,
    );
    expect(queued.rows.map((row) => row.id)).toEqual([String(vipInterest.id)]);
    await deliverInterestAndNotice(vipInterest.id);
    await deliverInterestAndNotice(fanInterest.id);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ to: vip.email });
    await payload.update({
      collection: 'products',
      id: product.id,
      overrideAccess: true,
      data: { dropAt: new Date(Date.now() - 1000).toISOString() },
    });
    await deliverInterestAndNotice(fanInterest.id);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]?.[0]).toMatchObject({ to: fan.email });
  });
  it('deduplicates across showcase/restock contexts and rearms only after stock becomes unavailable again', async () => {
    const user = await actor();
    const product = await makeProduct({
      variants: [{ sku: `restock-${run}`, stock: 0, reserved: 0 }],
    });
    const headers = await signedHeaders(user);
    const input = optin(product.id, user);
    Reflect.set(features, 'shopCheckout', false);
    await collectShopInterest(headers, input);
    const row = await interest(product.id, user.id);
    Reflect.set(features, 'shopCheckout', true);
    await collectShopInterest(headers, input);
    expect(
      (
        await payload.find({
          collection: 'shopInterests',
          overrideAccess: true,
          where: { product: { equals: product.id } },
        })
      ).totalDocs,
    ).toBe(1);
    await payload.db.drizzle.execute(
      sql`UPDATE products_variants SET stock=1 WHERE _parent_id=${product.id}`,
    );
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await deliverInterestAndNotice(row.id);
    await collectShopInterest(headers, input);
    await deliverInterestAndNotice(row.id);
    expect(send).toHaveBeenCalledTimes(1);
    await payload.db.drizzle.execute(
      sql`UPDATE products_variants SET stock=0 WHERE _parent_id=${product.id}`,
    );
    await collectShopInterest(headers, input);
    await payload.db.drizzle.execute(
      sql`UPDATE products_variants SET stock=1 WHERE _parent_id=${product.id}`,
    );
    await deliverInterestAndNotice(row.id);
    await deliverInterestAndNotice(row.id);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
