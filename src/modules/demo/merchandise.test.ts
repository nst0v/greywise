import { describe, expect, it, vi } from 'vitest';

import { plainBody } from '@/modules/forum/content-threads';

import { originalProduct, refreshMerchandise, seedMerchandise } from './merchandise';
import { demoTexts } from './seed-accounts';

import type { DemoWriter } from './writer';
import type { Locale } from '@/i18n/config';
import type { Product } from '@/payload-types';
import type { Payload } from 'payload';

vi.mock('@/lib/env', () => ({
  env: { DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify', NODE_ENV: 'test' },
}));
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('payload')>()),
  createLocalReq: async ({ req }: { req: object }, payload: unknown) => ({ ...req, payload }),
}));

const batch = '12345678-1234-1234-1234-123456789abc';
const stamp = new Date(0).toISOString();
function sample(locale: Locale): Product {
  return {
    id: 8,
    category: 2,
    demo: true,
    slug: 'demo-object-8',
    title: demoTexts[locale].products[7],
    description: plainBody(demoTexts[locale].productNotes[7]),
    isActive: true,
    _status: 'published',
    prices: [{ currency: 'EUR', amount: 1750 }],
    variants: [{ sku: `DEMO-${batch}-8`, stock: 17, reserved: 2 }],
    images: [27, 28].map((id) => ({
      id,
      alt: '',
      demo: true,
      filename: `demo-${batch}-art-${id}.webp`,
      createdAt: stamp,
      updatedAt: stamp,
    })),
    createdAt: stamp,
    updatedAt: stamp,
  };
}

describe('demo merchandise', () => {
  it('associates each product with its own image and publishes the hoodie last', async () => {
    let id = 0;
    const bilingual = vi.fn<DemoWriter['bilingual']>(async () => ({ id: ++id }));
    await seedMerchandise({ bilingual } as unknown as DemoWriter, batch, Date.now());
    const products = bilingual.mock.calls.filter(([collection]) => collection === 'products');
    const files = bilingual.mock.calls.filter(([collection]) => collection === 'media');
    expect(files).toHaveLength(13);
    expect(products).toHaveLength(13);
    for (const [index, [, data]] of products.entries()) {
      expect(files[index]?.[2]?.name).toBe(`demo-${batch}-product-${index + 1}.webp`);
      expect(files[index]?.[2]?.mimetype).toBe('image/webp');
      expect(data('ru').images).toEqual([index * 2 + 2]);
      expect(data('uk').images).toEqual(data('ru').images);
      expect(files[index]?.[1]('uk').alt).not.toMatch(/[ыэъё]/iu);
    }
    const last = products.at(-1)?.[1];
    expect(last?.('ru').title).toContain('Худи');
    expect(last?.('uk').title).toContain('Худі');
    expect(last?.('uk').variants).toMatchObject([{ size: 'S' }, { size: 'M' }, { size: 'L' }]);
    expect(products[7]?.[1]('uk').title).toContain('Постер');
    expect(products[0]?.[1]('ru').variants).toMatchObject([{ stock: 0 }]);
    expect(products[11]?.[1]('ru').prices).toMatchObject([
      { amount: 2350 },
      { amount: 177000 },
      { amount: 80500 },
    ]);
  });
  it('rejects a modified draft, description, foreign image or non-demo record', () => {
    const original = sample('uk');
    expect(originalProduct(original, 'uk', batch, 8)).toBe(true);
    for (const edit of [
      { _status: 'draft' as const },
      { demo: false },
      { description: plainBody('Зміна') },
      { images: [58, 59] },
      { deletedAt: stamp },
      { slug: 'custom' },
    ]) {
      expect(originalProduct({ ...original, ...edit }, 'uk', batch, 8)).toBe(false);
    }
  });
  it('replaces only the photo and copy once, preserving SKUs, inventory and prices', async () => {
    const filenames: string[] = [];
    const create = vi.fn(
      async ({ data, file }: { data: Record<string, unknown>; file?: { name: string } }) => {
        if (file) filenames.push(file.name);
        return { ...data, id: 100 + filenames.length };
      },
    );
    const update = vi.fn(async (_input: { id: number; data: Record<string, unknown> }) => ({}));
    const commitTransaction = vi.fn();
    const rollbackTransaction = vi.fn();
    const payload = {
      db: {
        beginTransaction: async () => 1,
        commitTransaction,
        rollbackTransaction,
        sessions: { '1': { db: { execute: async () => ({ rows: [{ id: 8 }] }) } } },
      },
      find: async ({ collection, locale }: { collection: string; locale: Locale }) => {
        if (collection === 'productCategories')
          return { docs: [{ id: 2, demo: true, _status: 'published' }], totalDocs: 1 };
        if (collection === 'media') return { docs: filenames.map((filename) => ({ filename })) };
        return { docs: [sample(locale)] };
      },
      collections: {
        media: { config: { fields: [] } },
        products: { config: { versions: true, fields: [] } },
      },
      create,
      update,
    } as unknown as Payload;
    expect(await refreshMerchandise(payload)).toMatchObject({ updated: 1, created: 1 });
    const patches = update.mock.calls.filter(([operation]) => operation.id === 8);
    expect(patches).toHaveLength(2);
    for (const [operation] of patches)
      expect(Object.keys(operation.data).sort()).toEqual(['description', 'images']);
    const writes = update.mock.calls.length;
    expect(await refreshMerchandise(payload)).toMatchObject({ updated: 0, created: 0 });
    expect(update).toHaveBeenCalledTimes(writes);
    expect(create).toHaveBeenCalledTimes(3);
    expect(commitTransaction).toHaveBeenCalledTimes(2);
    expect(rollbackTransaction).not.toHaveBeenCalled();
  });
});
