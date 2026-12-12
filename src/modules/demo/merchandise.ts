import 'server-only';

import { isDeepStrictEqual } from 'node:util';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';

import { env } from '@/lib/env';
import { plainBody } from '@/modules/forum/content-threads';

import { readDemoPhoto, uploadFile } from './assets';
import { assertDemoDatabase } from './guard';
import { hoodieNumber, merchandiseCopy } from './merchandise-copy';
import { demoTexts } from './seed-accounts';
import { demoContext, demoDate, demoWriter, type DemoWriter } from './writer';

import type { Locale } from '@/i18n/config';
import type { Product } from '@/payload-types';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';

const slug = (number: number) => `demo-object-${number}`;
const categorySlug = 'demo-paper-things';
const photoName = (batch: string, number: number) => `demo-${batch}-product-${number}.webp`;

async function productPhoto(writer: DemoWriter, batch: string, number: number) {
  const image = await readDemoPhoto(`product-${number}`);
  const media = await writer.bilingual(
    'media',
    (locale) => ({
      alt: merchandiseCopy(locale, number).description,
    }),
    uploadFile(image, photoName(batch, number), 'image/webp'),
  );
  return media.id;
}

async function createProduct(
  writer: DemoWriter,
  category: number,
  batch: string,
  number: number,
  now: number,
) {
  const photo = await productPhoto(writer, batch, number);
  const index = number - 1;
  const hoodie = number === hoodieNumber;
  const sku = `DEMO-${batch}-${number}`;
  return writer.bilingual('products', (locale) => {
    const { title, description, color } = merchandiseCopy(locale, number);
    return {
      title,
      slug: slug(number),
      category,
      description: plainBody(description),
      shippingInfo: demoTexts[locale].shipping,
      images: [photo],
      isActive: true,
      isDrop: index < 2,
      dropAt: hoodie ? null : demoDate(now, 2),
      prices: [
        { currency: 'EUR', amount: hoodie ? 5900 : 700 + index * 150 },
        { currency: 'RUB', amount: hoodie ? 590000 : 45000 + index * 12000 },
        { currency: 'UAH', amount: hoodie ? 270000 : 20000 + index * 5500 },
      ],
      variants: hoodie
        ? ['S', 'M', 'L'].map((size) => ({
            sku: `${sku}-${size}`,
            size,
            color,
            stock: 5,
            reserved: 0,
          }))
        : [{ sku, size: 'ONE SIZE', stock: index === 0 ? 0 : 3 + index * 2, reserved: 0, color }],
      publishedAt: demoDate(now, hoodie ? 0 : 20),
    };
  });
}

export async function seedMerchandise(writer: DemoWriter, batch: string, now: number) {
  const category = await writer.bilingual('productCategories', (locale) => ({
    title: demoTexts[locale].productCategory,
    slug: categorySlug,
    publishedAt: demoDate(now, 40),
  }));
  // The storefront orders by creation time and id, newest first.
  for (let n = 1; n <= hoodieNumber; n++) await createProduct(writer, category.id, batch, n, now);
}

function categoryId(product: Product) {
  return typeof product.category === 'number' ? product.category : product.category.id;
}

export function originalProduct(product: Product, locale: Locale, batch: string, number: number) {
  const copy = demoTexts[locale];
  const note = copy.productNotes[number - 1];
  return Boolean(
    note &&
    product.demo &&
    !product.deletedAt &&
    product._status === 'published' &&
    product.isActive &&
    product.slug === slug(number) &&
    product.title === copy.products[number - 1] &&
    isDeepStrictEqual(product.description, plainBody(note)) &&
    product.variants.length === 1 &&
    product.variants[0]?.id &&
    product.variants[0]?.sku === `DEMO-${batch}-${number}` &&
    product.variants[0].size === 'ONE SIZE' &&
    product.variants[0].color === (locale === 'ru' ? 'Бумажный' : 'Паперовий') &&
    product.images?.length === 2 &&
    product.images.every(
      (image, i) =>
        typeof image !== 'number' &&
        image.demo === true &&
        image.filename === `demo-${batch}-art-${number + 19 + i}.webp`,
    ),
  );
}

async function refresh(req: PayloadRequest) {
  const { payload } = req;
  const db = payload.db.sessions?.[String(await req.transactionID)]?.db as
    Pick<PostgresAdapter['drizzle'], 'execute'> | undefined;
  if (!db) throw new Error('Missing demo merchandise transaction.');
  // The original writer makes two drafts followed by one publication. An
  // extra version, even an unpublished one, belongs to an editor.
  const rows = await db.execute(sql`
    SELECT p.id FROM products p
    WHERE p.demo=true AND p.deleted_at IS NULL
      AND (SELECT count(*) FROM _products_v v WHERE v.parent_id=p.id)=3
      AND EXISTS(SELECT 1 FROM _products_v v WHERE v.parent_id=p.id AND v.latest AND v.version__status='published')
    ORDER BY p.id FOR UPDATE OF p
  `);
  const eligible = new Set(rows.rows.map((row) => Number(row.id)));
  const base = {
    req,
    overrideAccess: true,
    depth: 1,
    trash: true,
    fallbackLocale: false,
    limit: 100,
  } as const;
  const category = await payload.find({
    ...base,
    collection: 'productCategories',
    locale: 'ru',
    where: { slug: { equals: categorySlug } },
  });
  const group = category.docs[0];
  const result = { updated: 0, created: 0, skipped: 0 };
  if (!group?.demo || group.deletedAt || group._status !== 'published' || category.totalDocs !== 1)
    return result;
  const read = (locale: Locale) =>
    payload.find({
      ...base,
      collection: 'products',
      locale,
      where: { or: [{ demo: { equals: true } }, { slug: { equals: slug(hoodieNumber) } }] },
    });
  const ru = await read('ru');
  const uk = await read('uk');
  if (ru.hasNextPage || uk.hasNextPage) throw new Error('Ambiguous demo merchandise dataset.');
  const samples = ru.docs.filter((product) => product.demo && categoryId(product) === group.id);
  const batches = new Set(
    samples.flatMap((product) => {
      const match = /^DEMO-([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12})-(?:[1-9]|1[0-2])$/u.exec(
        product.variants[0]?.sku ?? '',
      );
      return match?.[1] ? [match[1]] : [];
    }),
  );
  const [batch] = batches;
  if (!batch || batches.size !== 1) return result;
  const files = await payload.find({
    ...base,
    collection: 'media',
    depth: 0,
    locale: 'ru',
    where: {
      filename: { in: Array.from({ length: hoodieNumber }, (_, i) => photoName(batch, i + 1)) },
    },
  });
  const names = new Set(files.docs.map((file) => file.filename));
  const writer = demoWriter(payload, undefined, req);
  for (let number = 1; number < hoodieNumber; number++) {
    const original = samples.find((p) => p.slug === slug(number));
    const sibling = uk.docs.find((p) => p.id === original?.id);
    if (
      !original ||
      !sibling ||
      !eligible.has(original.id) ||
      names.has(photoName(batch, number)) ||
      original.variants[0]?.id !== sibling.variants[0]?.id ||
      !originalProduct(original, 'ru', batch, number) ||
      !originalProduct(sibling, 'uk', batch, number)
    ) {
      result.skipped++;
      continue;
    }
    const photo = await productPhoto(writer, batch, number);
    // Keep Payload's shared row ID and inventory hook. Only color is localized.
    for (const locale of ['ru', 'uk'] as const) {
      const source = locale === 'ru' ? original : sibling;
      const { color, description } = merchandiseCopy(locale, number);
      const variants = source.variants.map((row) => ({ ...row, color }));
      const saved = await payload.update({
        collection: 'products',
        id: original.id,
        locale,
        req,
        overrideAccess: true,
        depth: 0,
        context: { ...demoContext },
        data: {
          images: [photo],
          description: plainBody(description),
          variants: structuredClone(variants),
        },
      });
      if (
        !isDeepStrictEqual(saved.variants, variants) ||
        !isDeepStrictEqual(saved.prices, source.prices)
      )
        throw new Error('Unexpected change to demo product variants or prices.');
    }
    result.updated++;
  }
  const occupied = [...ru.docs, ...uk.docs].some(
    (product) =>
      product.slug === slug(hoodieNumber) ||
      product.variants.some((variant) => variant.sku.startsWith(`DEMO-${batch}-13-`)),
  );
  if (!occupied && !names.has(photoName(batch, hoodieNumber))) {
    await createProduct(writer, group.id, batch, hoodieNumber, Date.now());
    result.created++;
  }
  return result;
}

export async function refreshMerchandise(payload: Payload) {
  assertDemoDatabase(env.DATABASE_URI, env.NODE_ENV, 'placeholders');
  const transactionID = await payload.db.beginTransaction();
  if (transactionID == null) throw new Error('Demo merchandise requires a transaction.');
  try {
    const req = await createLocalReq(
      { req: { transactionID, context: { ...demoContext } } },
      payload,
    );
    const result = await refresh(req);
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}
