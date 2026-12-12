import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { plainBody } from '@/modules/forum/content-threads';

import { readDemoPhoto } from './assets';
import { originalProduct, refreshMerchandise, seedMerchandise } from './merchandise';
import { merchandiseCopy } from './merchandise-copy';
import { demoTexts } from './seed-accounts';

import type { DemoWriter } from './writer';
import type { Locale } from '@/i18n/config';
import type { Product } from '@/payload-types';
import type { File, Payload } from 'payload';

vi.mock('@/lib/env', () => ({
  env: { DATABASE_URI: 'postgresql://localhost/greywiese_demo_verify', NODE_ENV: 'test' },
}));
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('payload')>()),
  createLocalReq: async ({ req }: { req: object }, payload: unknown) => ({ ...req, payload }),
}));

const batch = '12345678-1234-1234-1234-123456789abc';
const stamp = new Date(0).toISOString();
type Write = {
  req: { transactionID: number; context?: { _payloadCloudStorage?: { file: File } } };
  collection: string;
  data: Record<string, unknown>;
  locale: Locale;
  file?: File;
};

const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');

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
    variants: [
      {
        id: 'variant-8',
        sku: `DEMO-${batch}-8`,
        size: 'ONE SIZE',
        color: locale === 'ru' ? 'Бумажный' : 'Паперовий',
        stock: 17,
        reserved: 2,
      },
    ],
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
    expect(new Set(files.map(([, , file]) => file && digest(file.data))).size).toBe(13);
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
      ...[{ sku: `DEMO-${batch}-80` }, { size: 'L' }, { color: 'Мідний' }, { id: null }].map(
        (patch) => ({ variants: original.variants.map((row) => ({ ...row, ...patch })) }),
      ),
    ]) {
      expect(originalProduct({ ...original, ...edit }, 'uk', batch, 8)).toBe(false);
    }
  });
  function fixture() {
    const filenames: string[] = [];
    const stored = new Map<number, string>();
    // Mirror preserveFileData and getIncomingFiles in Payload's cloud-storage plugin.
    function store(id: number, { req, collection, file }: Write) {
      if (collection !== 'media') return;
      expect(req.transactionID).toBe(1);
      req.context ??= {};
      if (file) req.context._payloadCloudStorage ??= { file };
      const upload = file ?? req.context._payloadCloudStorage?.file;
      if (upload) stored.set(id, digest(upload.data));
    }
    const create = vi.fn(async (write: Write) => {
      if (write.file) filenames.push(write.file.name);
      const id = 100 + filenames.length;
      store(id, write);
      return { ...write.data, id };
    });
    const update = vi.fn(async (write: Write & { id: number }) => {
      store(write.id, write);
      return { ...sample(write.locale), ...write.data };
    });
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
    return { payload, update, create, commitTransaction, rollbackTransaction, stored };
  }
  it('keeps separate upload buffers through translations in a single transaction', async () => {
    const { payload, stored } = fixture();
    await refreshMerchandise(payload);
    expect(stored.get(101)).toBe(digest(await readDemoPhoto('product-8')));
    expect(stored.get(102)).toBe(digest(await readDemoPhoto('product-13')));
  });
  it('rolls back changes if inventory or prices drift during a refresh', async () => {
    for (const field of ['stock', 'reserved', 'amount'] as const) {
      const { payload, update, commitTransaction, rollbackTransaction } = fixture();
      const doc = sample('ru');
      update.mockResolvedValueOnce(doc).mockResolvedValueOnce({
        ...doc,
        variants: doc.variants.map((row) => ({
          ...row,
          color: merchandiseCopy('ru', 8).color,
          ...(field === 'amount' ? {} : { [field]: 0 }),
        })),
        prices: field === 'amount' ? doc.prices.map((row) => ({ ...row, amount: 0 })) : doc.prices,
      });
      await expect(refreshMerchandise(payload)).rejects.toThrow('variants or prices');
      expect(commitTransaction).not.toHaveBeenCalled();
      expect(rollbackTransaction).toHaveBeenCalledOnce();
    }
  });
  it('replaces the photo, copy and original colors once, preserving SKUs, inventory and prices', async () => {
    const { payload, update, create, commitTransaction, rollbackTransaction } = fixture();
    expect(await refreshMerchandise(payload)).toMatchObject({ updated: 1, created: 1 });
    const patches = update.mock.calls.filter(([operation]) => operation.id === 8);
    expect(patches).toHaveLength(2);
    for (const [{ locale, data }] of patches) {
      expect(Object.keys(data).sort()).toEqual(['description', 'images', 'variants']);
      expect(data.variants).toEqual([
        { ...sample(locale).variants[0], color: merchandiseCopy(locale, 8).color },
      ]);
    }
    const writes = update.mock.calls.length;
    expect(await refreshMerchandise(payload)).toMatchObject({ updated: 0, created: 0 });
    expect(update).toHaveBeenCalledTimes(writes);
    expect(create).toHaveBeenCalledTimes(3);
    expect(commitTransaction).toHaveBeenCalledTimes(2);
    expect(rollbackTransaction).not.toHaveBeenCalled();
  });
});
