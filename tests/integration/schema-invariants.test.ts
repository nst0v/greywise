import { randomInt, randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { createFactoryGraph, deleteFactoryGraph } from '@/testing/factories';

import type { User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
let refs: Record<string, number> = {};
let user: User;
const extras: { collection: CollectionSlug; id: number }[] = [];
const index = randomInt(9000, 9900);

function reference(slug: string): number {
  const id = refs[slug];
  if (id === undefined) throw new Error(`Missing integration fixture: ${slug}`);
  return id;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  refs = await createFactoryGraph(payload, 'ru', index);
  user = await payload.findByID({
    collection: 'users',
    id: reference('users'),
    overrideAccess: true,
    depth: 0,
  });
}, 120_000);

afterAll(async () => {
  if (!payload) return;
  try {
    for (const { collection, id } of extras.reverse())
      await payload.delete({ collection, id, overrideAccess: true, depth: 0 });
    await deleteFactoryGraph(payload, refs);
  } finally {
    await payload.destroy();
  }
}, 60_000);

describe('schema PostgreSQL constraints and authorized writes', () => {
  it('lets exactly one concurrent write claim a localized slug', async () => {
    const slug = `race-${randomUUID()}`;
    const results = await Promise.allSettled(
      [1, 2].map((number) =>
        payload.create({
          collection: 'postCategories',
          locale: 'ru',
          overrideAccess: true,
          data: { title: `Категория гонки ${number}`, slug },
        }),
      ),
    );
    for (const result of results)
      if (result.status === 'fulfilled')
        extras.push({ collection: 'postCategories', id: result.value.id });
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });

  it('allows the same slug in different locales without fallback collisions', async () => {
    const slug = `locale-${randomUUID()}`;
    for (const locale of ['ru', 'uk'] as const) {
      const doc = await payload.create({
        collection: 'postCategories',
        locale,
        overrideAccess: true,
        data: { title: locale === 'ru' ? 'Письма домой' : 'Листи додому', slug },
      });
      extras.push({ collection: 'postCategories', id: doc.id });
    }
    const records = await Promise.all(
      (['ru', 'uk'] as const).map((locale) =>
        payload.find({
          collection: 'postCategories',
          locale,
          fallbackLocale: false,
          overrideAccess: true,
          where: { slug: { equals: slug } },
          limit: 2,
          depth: 0,
        }),
      ),
    );
    expect(records.map((record) => record.totalDocs)).toEqual([1, 1]);
    expect(records[0]?.docs[0]?.id).not.toBe(records[1]?.docs[0]?.id);
  });

  it('enforces globally unique variant SKUs across different products', async () => {
    await expect(
      payload.create({
        collection: 'products',
        locale: 'ru',
        overrideAccess: true,
        data: {
          category: reference('productCategories'),
          title: 'Второй пример товара',
          slug: `second-product-${randomUUID()}`,
          prices: [{ currency: 'RUB', amount: 150000 }],
          variants: [{ sku: `DEMO-NOTEBOOK-ru-${index}`, stock: 5, reserved: 0 }],
        },
      }),
    ).rejects.toBeDefined();
  });

  it('enforces one contest vote per user regardless of the upload', async () => {
    const anotherUpload = await payload.create({
      collection: 'fanUploads',
      overrideAccess: true,
      data: {
        author: user.id,
        kind: 'text',
        source: 'upload',
        language: 'ru',
        caption: 'Ещё одна работа из примера',
        status: 'approved',
        contest: reference('contests'),
      },
    });
    extras.push({ collection: 'fanUploads', id: anotherUpload.id });
    await expect(
      payload.create({
        collection: 'contestVotes',
        overrideAccess: true,
        data: {
          contest: reference('contests'),
          upload: anotherUpload.id,
          user: reference('users'),
        },
      }),
    ).rejects.toBeDefined();
  });

  it('deduplicates webhook events and provider payment IDs at the database boundary', async () => {
    await expect(
      payload.create({
        collection: 'webhookEvents',
        overrideAccess: true,
        data: {
          provider: 'fake',
          eventId: `demo-event-ru-${index}`,
          payload: { demo: true },
          status: 'pending',
        },
      }),
    ).rejects.toBeDefined();
    await expect(
      payload.create({
        collection: 'payments',
        overrideAccess: true,
        data: {
          user: reference('users'),
          provider: 'fake',
          providerPaymentId: `demo-payment-ru-${index}`,
          idempotencyKey: `other-${randomUUID()}`,
          status: 'pending',
          amount: 150000,
          currency: 'RUB',
        },
      }),
    ).rejects.toBeDefined();
  });

  it('keeps financial writes internal and hides provider payloads from their owner', async () => {
    const payment = await payload.findByID({
      collection: 'payments',
      id: reference('payments'),
      user,
      overrideAccess: false,
      depth: 0,
    });
    expect(payment.user).toBe(user.id);
    expect(payment.payload).toBeUndefined();
    await expect(
      payload.update({
        collection: 'payments',
        id: payment.id,
        user,
        overrideAccess: false,
        data: { status: 'succeeded' },
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      payload.update({
        collection: 'orders',
        id: reference('orders'),
        user,
        overrideAccess: false,
        data: { total: 0 },
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      payload.findByID({
        collection: 'payments',
        id: payment.id,
        overrideAccess: false,
        user: { ...user, id: user.id + 1000000 },
        depth: 0,
      }),
    ).rejects.toBeDefined();
  });

  it('prevents a fan from setting privilege, consent and counter fields while updating their profile', async () => {
    const updated = await payload.update({
      collection: 'users',
      id: user.id,
      user,
      overrideAccess: false,
      data: {
        name: 'Новое имя из примера',
        roles: ['admin'],
        xp: 100000,
        level: 50,
        consentPdAt: '2026-01-01T00:00:00.000Z',
      },
    });
    expect(updated.name).toBe('Новое имя из примера');
    expect(updated.roles).toEqual(['fan']);
    expect(updated.xp).toBe(user.xp);
    expect(updated.level).toBe(user.level);
    expect(updated.consentPdAt ?? null).toBe(user.consentPdAt ?? null);
  });

  it('hides inactive plans and products even when the caller knows their IDs', async () => {
    await expect(
      payload.findByID({
        collection: 'plans',
        id: reference('plans'),
        overrideAccess: false,
        depth: 0,
      }),
    ).rejects.toBeDefined();
    await expect(
      payload.findByID({
        collection: 'products',
        id: reference('products'),
        overrideAccess: false,
        depth: 0,
      }),
    ).rejects.toBeDefined();
  });
});
