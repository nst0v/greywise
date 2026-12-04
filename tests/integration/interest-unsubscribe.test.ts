import { randomBytes } from 'node:crypto';

import { afterAll, beforeAll, expect, it, vi } from 'vitest';

vi.mock('@/lib/rate-limit', () => ({ checkWriteRateLimit: async () => ({ allowed: true }) }));

import { GET, POST } from '@/app/api/notifications/interest-unsubscribe/route';
import { features } from '@/config/features';
import { getPayloadClient } from '@/lib/payload';
import { verifyInterestUnsubscribeToken } from '@/modules/notifications/interest-unsubscribe';
import { deliverShopInterest } from '@/modules/shop/notifications';

import type { Payload } from 'payload';

let payload: Payload;
let category = 0;
let product = 0;
const interests: number[] = [];
const originalCheckout = features.shopCheckout;
const emailMessages: { html?: unknown; headers?: unknown }[] = [];
const suffix = randomBytes(6).toString('hex');

beforeAll(async () => {
  payload = await getPayloadClient();
  vi.spyOn(payload, 'sendEmail').mockImplementation(async (message) => {
    emailMessages.push(message);
    return { messageId: 'interest-test.invalid' };
  });
  Reflect.set(features, 'shopCheckout', true);
  category = (
    await payload.create({
      collection: 'productCategories',
      overrideAccess: true,
      locale: 'ru',
      data: { title: 'Пример', slug: `interest-unsubscribe-${suffix}` },
    })
  ).id;
  product = (
    await payload.create({
      collection: 'products',
      overrideAccess: true,
      locale: 'ru',
      data: {
        title: 'Вещь на память',
        slug: `interest-unsubscribe-${suffix}`,
        category,
        singleLanguage: true,
        _status: 'published',
        isActive: true,
        prices: [{ currency: 'EUR', amount: 1500 }],
        variants: [{ sku: `UNSUBSCRIBE-${suffix}`, stock: 2, reserved: 0 }],
      },
    })
  ).id;
  await payload.update({
    collection: 'products',
    id: product,
    overrideAccess: true,
    locale: 'uk',
    data: { title: 'Річ на згадку', slug: `interest-unsubscribe-${suffix}` },
  });
}, 30_000);

afterAll(async () => {
  Reflect.set(features, 'shopCheckout', originalCheckout);
  vi.restoreAllMocks();
  for (const id of interests)
    await payload.delete({
      collection: 'shopInterests',
      overrideAccess: true,
      where: { id: { equals: id } },
    });
  if (product) await payload.delete({ collection: 'products', id: product, overrideAccess: true });
  if (category)
    await payload.delete({ collection: 'productCategories', id: category, overrideAccess: true });
  await payload?.destroy();
}, 30_000);

it.each(['ru', 'uk'] as const)(
  'sends a guest %s stock email with a footer and one-click headers, then atomically removes only its opt-in',
  async (locale) => {
    const row = await payload.create({
      collection: 'shopInterests',
      overrideAccess: true,
      data: {
        product,
        key: `interest-${suffix}-${locale}`,
        locale,
        kind: 'restock',
        email: `interest-${suffix}-${locale}@example.invalid`,
      },
    });
    interests.push(row.id);
    await deliverShopInterest(payload, row.id);
    const mail = emailMessages.at(-1);
    const headers = mail?.headers as Record<string, string> | undefined;
    const header = headers?.['List-Unsubscribe'];
    if (!header) throw new Error('missing_interest_unsubscribe_header');
    const url = header.slice(1, -1);
    const token = new URL(url).searchParams.get('token') ?? '';
    expect(verifyInterestUnsubscribeToken(token)).toMatchObject({
      scope: 'shop-interest',
      id: row.id,
      locale,
    });
    expect(headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
    expect(mail?.html).toContain(`lang="${locale}"`);
    expect(mail?.html).toContain(url.replaceAll('&', '&amp;'));
    expect((await GET(new Request(url))).status).toBe(200);
    expect(
      (
        await payload.count({
          collection: 'shopInterests',
          overrideAccess: true,
          where: { id: { equals: row.id } },
        })
      ).totalDocs,
    ).toBe(1);
    const post = () =>
      POST(
        new Request(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: 'List-Unsubscribe=One-Click',
        }),
      );
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(200);
    expect(
      (
        await payload.count({
          collection: 'shopInterests',
          overrideAccess: true,
          where: { id: { equals: row.id } },
        })
      ).totalDocs,
    ).toBe(0);
    const replacement = await payload.create({
      collection: 'shopInterests',
      overrideAccess: true,
      data: { product, key: row.key, locale, kind: 'restock', email: row.email },
    });
    interests.push(replacement.id);
    expect((await post()).status).toBe(200);
    expect(
      (
        await payload.count({
          collection: 'shopInterests',
          overrideAccess: true,
          where: { id: { equals: replacement.id } },
        })
      ).totalDocs,
    ).toBe(1);
  },
  30_000,
);
