import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { adjustStock, getShopAdminData } from '@/modules/shop/admin';
import { exportOrdersCsv, exportPackingSlip } from '@/modules/shop/exports';
import { userFactory } from '@/testing/factories/identity';

import type { Product, User } from '@/payload-types';
import type { Payload } from 'payload';

let payload: Payload;
let editor: User;
let product: Product;
let category = 0;
let order = 0;
const run = Date.now();
const sku = `SHOP-ADMIN-${randomUUID()}`;
beforeAll(async () => {
  payload = await getPayloadClient();
  editor = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: userFactory('uk', run % 1_000_000_000, 'artist'),
  });
  category = (
    await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      data: { title: 'Приклад', slug: `shop-admin-category-${run}` },
    })
  ).id;
  product = await payload.create({
    collection: 'products',
    overrideAccess: true,
    data: {
      category,
      title: 'Річ на згадку',
      slug: `shop-admin-${run}`,
      isActive: true,
      prices: [{ currency: 'EUR', amount: 1500 }],
      variants: [{ sku, stock: 5, reserved: 0 }],
    },
  });
  order = (
    await payload.create({
      collection: 'orders',
      overrideAccess: true,
      data: {
        user: editor.id,
        number: `SHOP-ADMIN-${run}`,
        currency: 'EUR',
        status: 'pending',
        shippingMethod: 'pickup',
        subtotal: 1500,
        discount: 0,
        shippingCost: 0,
        total: 1500,
        items: [{ sku, titleSnapshot: 'Річ на згадку', price: 1500, qty: 1 }],
        contact: { name: 'Example fixture', email: 'shop-admin@example.invalid' },
      },
    })
  ).id;
}, 30000);
afterAll(async () => {
  if (!payload) return;
  await payload.delete({
    collection: 'stockAdjustments',
    overrideAccess: true,
    where: { sku: { equals: sku } },
  });
  if (order) await payload.delete({ collection: 'orders', id: order, overrideAccess: true });
  if (product)
    await payload.delete({ collection: 'products', id: product.id, overrideAccess: true });
  if (category)
    await payload.delete({ collection: 'productCategories', id: category, overrideAccess: true });
  if (editor)
    await payload.delete({
      collection: 'notifications',
      overrideAccess: true,
      where: { user: { equals: editor.id } },
    });
  if (editor) await payload.delete({ collection: 'users', id: editor.id, overrideAccess: true });
  await payload.destroy();
}, 30000);
describe('shop admin database journey', () => {
  it('records a reasoned stock adjustment atomically and refuses an impossible stock decrease', async () => {
    expect(
      await adjustStock(payload, editor, {
        sku,
        delta: 2,
        reason: 'Повернення примірника зі зйомки',
      }),
    ).toEqual({ ok: true, stock: 7 });
    const ledger = await payload.find({
      collection: 'stockAdjustments',
      overrideAccess: true,
      where: { sku: { equals: sku } },
      depth: 0,
    });
    expect(ledger.docs).toHaveLength(1);
    expect(ledger.docs[0]).toMatchObject({
      delta: 2,
      beforeStock: 5,
      afterStock: 7,
      actor: editor.id,
    });
    await expect(
      adjustStock(payload, editor, { sku, delta: -8, reason: 'Перевірка меж' }),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (await payload.findByID({ collection: 'products', id: product.id, overrideAccess: true }))
        .variants[0]?.stock,
    ).toBe(7);
  });
  it('protects generic CMS inventory edits while letting an artist open operational data and localized exports', async () => {
    const current = await payload.findByID({
      collection: 'products',
      id: product.id,
      overrideAccess: true,
    });
    await expect(
      payload.update({
        collection: 'products',
        id: product.id,
        overrideAccess: true,
        data: { variants: current.variants.map((row) => ({ ...row, stock: 99 })) },
      }),
    ).rejects.toMatchObject({ status: 403 });
    const data = await getShopAdminData(payload, editor, 'uk');
    expect(data.orders.some((row) => row.id === order)).toBe(true);
    expect(await exportOrdersCsv(payload, editor, 'uk')).toContain('Замовлення');
    const pdf = Buffer.from(await exportPackingSlip(payload, editor, 'uk', order));
    expect(pdf.toString('ascii', 0, 8)).toBe('%PDF-1.4');
  });
});
