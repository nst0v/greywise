import { randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { features } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { collectShopInterest } from '@/modules/shop/interests';
import { deliverShopInterest, queueDueShopInterests } from '@/modules/shop/notifications';
import { getShopCatalog, getShopProduct } from '@/modules/shop/queries';

import type { Payload } from 'payload';

let payload: Payload;
let category: number;
let product: number;
const run = randomUUID();
const interests: number[] = [];
const initial = features.shopCheckout;
beforeAll(async () => {
  payload = await getPayloadClient();
  category = (
    await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Вещи для проверки',
        slug: `test-shop-category-${run}`,
        singleLanguage: true,
        _status: 'published',
      },
    })
  ).id;
  product = (
    await payload.create({
      collection: 'products',
      overrideAccess: true,
      locale: 'ru',
      data: {
        category,
        title: 'Блокнот для песен',
        slug: `test-shop-interest-${run}`,
        singleLanguage: true,
        _status: 'published',
        isActive: true,
        prices: [
          { currency: 'EUR', amount: 1500, vipAmount: 1200 },
          { currency: 'RUB', amount: 100 },
        ],
        variants: [
          { sku: `interest-${run}`, stock: 0, reserved: 0, size: 'M', color: 'Оливковый' },
        ],
      },
    })
  ).id;
}, 30000);
afterEach(() => {
  Reflect.set(features, 'shopCheckout', initial);
  vi.restoreAllMocks();
});
afterAll(async () => {
  if (!payload) return;
  try {
    for (const id of interests)
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE task_slug='shop-interest-message' AND input->>'interestId'=${String(id)}`,
      );
    await payload.delete({
      collection: 'shopInterests',
      overrideAccess: true,
      where: { product: { equals: product } },
    });
    await payload.delete({ collection: 'products', id: product, overrideAccess: true });
    await payload.delete({ collection: 'productCategories', id: category, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
}, 30000);

describe('shop catalog and opt-in notifications on PostgreSQL', () => {
  it('filters a price in its selected currency and returns public live stock', async () => {
    const data = await getShopCatalog('ru', new Headers(), {
      category,
      currency: 'EUR',
      size: 'M',
      min: 10,
      max: 20,
    });
    expect(data.products.map((p) => p.id)).toEqual([product]);
    expect(data.total).toBe(1);
    expect(
      (
        await getShopCatalog('ru', new Headers(), { category, currency: 'EUR', min: '', max: '' })
      ).products.map((p) => p.id),
    ).toEqual([product]);
    expect(data.products[0]?.variants[0]?.available).toBe(0);
    expect(
      (await getShopCatalog('ru', new Headers(), { category, currency: 'EUR', max: 2 })).products,
    ).toEqual([]);
    expect(
      await getShopCatalog('ru', new Headers(), { category, currency: 'EUR', inStock: '1' }),
    ).toMatchObject({ products: [], total: 0 });
    expect(
      await getShopCatalog('ru', new Headers(), { category: `test-shop-category-${run}`, page: 2 }),
    ).toMatchObject({ products: [], total: 1, filters: { category: String(category) } });
    expect(
      (await getShopProduct('ru', new Headers(), `test-shop-interest-${run}`))?.product.title,
    ).toBe('Блокнот для песен');
  });
  it('collects showcase interest once, keeps it private and sends only after opening with stock', async () => {
    Reflect.set(features, 'shopCheckout', false);
    const input = {
      productId: product,
      channel: 'email',
      email: `shop-${run}@example.invalid`,
      locale: 'ru',
      consent: true,
    };
    await Promise.all([
      collectShopInterest(new Headers(), input),
      collectShopInterest(new Headers(), input),
    ]);
    const found = await payload.find({
      collection: 'shopInterests',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { product: { equals: product } },
    });
    expect(found.totalDocs).toBe(1);
    const interest = found.docs[0];
    if (!interest) throw new Error('Missing fixture interest');
    interests.push(interest.id);
    expect(interest.kind).toBe('showcase');
    await expect(
      payload.find({ collection: 'shopInterests', overrideAccess: false, depth: 0 }),
    ).rejects.toMatchObject({ status: 403 });
    const send = vi.spyOn(payload, 'sendEmail').mockResolvedValue({});
    await deliverShopInterest(payload, interest.id);
    expect(send).not.toHaveBeenCalled();
    Reflect.set(features, 'shopCheckout', true);
    await deliverShopInterest(payload, interest.id);
    expect(send).not.toHaveBeenCalled();
    await payload.db.drizzle.execute(
      sql`UPDATE products_variants SET stock=1 WHERE _parent_id=${product}`,
    );
    await queueDueShopInterests(payload);
    await deliverShopInterest(payload, interest.id);
    await deliverShopInterest(payload, interest.id);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: input.email,
      subject: expect.stringContaining('Блокнот'),
    });
  });
  it('rejects invalid addresses, forged Telegram identities and draft subscriptions', async () => {
    await expect(
      collectShopInterest(new Headers(), {
        productId: product,
        channel: 'email',
        email: 'broken',
        locale: 'uk',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      collectShopInterest(new Headers(), { productId: product, channel: 'telegram', locale: 'ru' }),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      collectShopInterest(new Headers(), {
        productId: product,
        channel: 'telegram',
        telegramId: '1234',
        locale: 'ru',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      collectShopInterest(new Headers(), {
        productId: 999999999,
        channel: 'email',
        email: `shop-${run}@example.invalid`,
        locale: 'ru',
        consent: true,
      }),
    ).rejects.toMatchObject({ code: 'missing' });
  });
});
