import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { currencies } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';
import { getLevel } from '@/modules/entitlements';
import { publicImage } from '@/modules/public-content/sanitize';
import { orderStatuses } from '@/modules/schema/commerce-constants';

import { getCart } from './cart';
import { readCartToken } from './token';

import type { ShopCatalog, ShopCart, ShopOrder, ShopProduct } from './view-types';
import type { Currency, Locale } from '@/i18n/config';
import type { Order, Product } from '@/payload-types';
import type { PayloadRequest } from 'payload';

const querySchema = z.object({
  category: z
    .union([z.number().int().positive(), z.string().min(1).max(160)])
    .optional()
    .catch(undefined),
  size: z.string().max(80).optional(),
  min: z
    .preprocess(
      (v) => (v === '' ? undefined : v),
      z.coerce.number().nonnegative().max(1e9).optional(),
    )
    .catch(undefined),
  max: z
    .preprocess(
      (v) => (v === '' ? undefined : v),
      z.coerce.number().nonnegative().max(1e9).optional(),
    )
    .catch(undefined),
  inStock: z.enum(['1', 'true', 'on']).optional().catch(undefined),
  sort: z.enum(['newest', 'priceAsc', 'priceDesc']).default('newest').catch('newest'),
  page: z.coerce.number().int().min(1).max(1000).default(1).catch(1),
  currency: z.enum(currencies).optional().catch(undefined),
});

export async function shopViewer(headers: Headers) {
  const payload = await getPayloadClient();
  const { user: candidate } = await payload.auth({ headers });
  const user =
    candidate && !candidate.bannedAt && !candidate.deletedAt && !candidate.anonymizedAt
      ? candidate
      : null;
  const req = await createLocalReq({ user: user ?? undefined, req: { headers } }, payload);
  const level = await getLevel(req);
  return { payload, user, req, level };
}

export async function projectShopProducts(
  req: PayloadRequest,
  products: Product[],
): Promise<ShopProduct[]> {
  if (!products.length) return [];
  const result = await req.payload.db.drizzle.execute(sql`
    SELECT sku, greatest(0, stock-reserved) AS available FROM products_variants
    WHERE _parent_id IN (${sql.join(
      products.map((p) => sql`${p.id}`),
      sql`,`,
    )})`);
  const availability = new Map(
    z
      .array(z.object({ sku: z.string(), available: z.coerce.number() }))
      .parse(result.rows)
      .map((r) => [r.sku, r.available]),
  );
  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    categoryId: typeof p.category === 'number' ? p.category : (p.category?.id ?? 0),
    images: (p.images ?? []).slice(0, 8).flatMap((m) => {
      const image = publicImage(m);
      return image ? [image] : [];
    }),
    prices: p.prices.map((r) => ({
      currency: r.currency,
      amount: r.amount,
      vipAmount: r.vipAmount ?? undefined,
    })),
    variants: p.variants.map((v) => ({
      sku: v.sku,
      size: v.size ?? undefined,
      color: v.color ?? undefined,
      label:
        (v.options ?? []).map((o) => o.value).join(' · ') ||
        [v.size, v.color].filter(Boolean).join(' · ') ||
        v.sku,
      available: Math.max(0, availability.get(v.sku) ?? 0),
      maxPerOrder: v.maxPerOrder ?? 5,
    })),
    isDrop: p.isDrop ?? false,
    dropAt: p.dropAt ?? undefined,
    vipEarlyAccessMinutes: p.vipEarlyAccessMinutes ?? 0,
    maxPerPerson: p.maxPerPerson ?? 5,
    sizeGuide: p.sizeGuide ?? undefined,
    shippingInfo: p.shippingInfo ?? undefined,
  }));
}

function visibleSql(level: number) {
  return sql`p.deleted_at IS NULL AND p.is_active=true AND p._status='published' AND (p.published_at IS NULL OR p.published_at<=now()) AND coalesce(p.min_level,0)<=${level}`;
}

export async function getShopCatalog(
  locale: Locale,
  headers: Headers,
  raw: unknown,
): Promise<ShopCatalog> {
  const q = querySchema.parse(raw);
  const { payload, req, user, level } = await shopViewer(headers);
  const currency = q.currency ?? user?.currency ?? 'EUR';
  const price = level > 0 ? sql`coalesce(pr.vip_amount,pr.amount)` : sql`pr.amount`;
  const order =
    q.sort === 'priceAsc'
      ? sql`price ASC,p.id DESC`
      : q.sort === 'priceDesc'
        ? sql`price DESC,p.id DESC`
        : sql`p.created_at DESC,p.id DESC`;
  const [rows, categories, sizes] = await Promise.all([
    payload.db.drizzle
      .execute(sql`SELECT p.id,${price} AS price FROM products p JOIN products_prices pr ON pr._parent_id=p.id AND pr.currency=${currency}
      WHERE ${visibleSql(level)}
      ${q.category ? (/^\d+$/u.test(String(q.category)) ? sql`AND p.category_id=${Number(q.category)}` : sql`AND EXISTS(SELECT 1 FROM product_categories_locales c WHERE c._parent_id=p.category_id AND c._locale=${locale} AND c.slug=${q.category})`) : sql``}
      ${q.min !== undefined ? sql`AND ${price}>=${Math.round(q.min * 100)}` : sql``}
      ${q.max !== undefined ? sql`AND ${price}<=${Math.round(q.max * 100)}` : sql``}
      ${q.size || q.inStock ? sql`AND EXISTS(SELECT 1 FROM products_variants v WHERE v._parent_id=p.id ${q.size ? sql`AND v.size=${q.size}` : sql``} ${q.inStock ? sql`AND v.stock>v.reserved` : sql``})` : sql``}
      ORDER BY ${order} LIMIT 13 OFFSET ${(q.page - 1) * 12}`),
    payload.find({
      collection: 'productCategories',
      req,
      overrideAccess: false,
      locale,
      depth: 0,
      limit: 100,
      sort: 'title',
    }),
    payload.db.drizzle.execute(
      sql`SELECT DISTINCT v.size FROM products_variants v JOIN products p ON p.id=v._parent_id WHERE ${visibleSql(level)} AND v.size IS NOT NULL ORDER BY v.size LIMIT 100`,
    ),
  ]);
  const ids = z
    .array(z.object({ id: z.coerce.number() }))
    .parse(rows.rows)
    .map((r) => r.id);
  const docs = ids.length
    ? (
        await payload.find({
          collection: 'products',
          req,
          overrideAccess: false,
          locale,
          depth: 1,
          limit: 12,
          where: { id: { in: ids.slice(0, 12) } },
        })
      ).docs
    : [];
  const products = await projectShopProducts(
    req,
    docs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
  );
  return {
    products,
    categories: categories.docs.map((c) => ({ id: c.id, title: c.title, slug: c.slug })),
    sizes: z
      .array(z.object({ size: z.string() }))
      .parse(sizes.rows)
      .map((r) => r.size),
    page: q.page,
    hasNextPage: ids.length > 12,
    currency,
    vip: level > 0,
  };
}

export async function getShopProduct(
  locale: Locale,
  headers: Headers,
  slug: string,
  currency?: Currency,
) {
  const { payload, req, user, level } = await shopViewer(headers);
  const found = await payload.find({
    collection: 'products',
    req,
    overrideAccess: false,
    locale,
    depth: 1,
    limit: 1,
    where: { slug: { equals: slug }, isActive: { equals: true }, _status: { equals: 'published' } },
  });
  const doc = found.docs[0];
  if (!doc) return null;
  const related = await payload.find({
    collection: 'products',
    req,
    overrideAccess: false,
    locale,
    depth: 1,
    limit: 3,
    where: {
      category: { equals: typeof doc.category === 'number' ? doc.category : doc.category.id },
      id: { not_equals: doc.id },
      isActive: { equals: true },
      _status: { equals: 'published' },
    },
  });
  const [product, ...others] = await projectShopProducts(req, [doc, ...related.docs]);
  if (!product) return null;
  return {
    product,
    related: others,
    currency: currency ?? user?.currency ?? 'EUR',
    vip: level > 0,
  };
}

export function toShopCart(cart: Awaited<ReturnType<typeof getCart>>): ShopCart {
  return {
    ...cart,
    items: cart.items.map((i) => ({
      ...i,
      slug: i.slug,
      previousUnitPrice: i.previousPrice,
      maxPerOrder: i.maxQty,
    })),
  };
}

export async function getShopCart(locale: Locale, headers: Headers, currency?: Currency) {
  const { payload, user } = await shopViewer(headers);
  const cart = await getCart(
    payload,
    user,
    readCartToken(headers) ?? '',
    currency ?? user?.currency ?? 'EUR',
    locale,
  );
  return { cart: toShopCart(cart), user: !!user };
}

export async function getShopOrder(
  locale: Locale,
  headers: Headers,
  id: number,
): Promise<ShopOrder | null> {
  if (!isEnabled('shopCheckout')) return null;
  const { payload, req, user } = await shopViewer(headers);
  if (!user) return null;
  const found = await payload.find({
    collection: 'orders',
    req,
    overrideAccess: false,
    locale,
    depth: 0,
    limit: 1,
    where: { id: { equals: id }, user: { equals: user.id } },
  });
  const order = found.docs[0];
  if (!order) return null;
  return toShopOrder(order);
}

function toShopOrder(order: Order): ShopOrder {
  return {
    ...order,
    timeline: (order.timeline ?? []).map((t) => ({
      status: z.enum(orderStatuses).parse(t.status),
      at: t.at,
    })),
    trackingNumber: order.trackingNumber ?? undefined,
  };
}

export async function getShopOrders(locale: Locale, headers: Headers, page = 1) {
  const { payload, req, user } = await shopViewer(headers);
  if (!isEnabled('shopCheckout') || !user) return { orders: [], page, hasNextPage: false };
  const found = await payload.find({
    collection: 'orders',
    req,
    overrideAccess: false,
    locale,
    depth: 0,
    limit: 20,
    page: z.number().int().min(1).max(10000).parse(page),
    sort: '-id',
    where: { user: { equals: user.id } },
  });
  return { orders: found.docs.map(toShopOrder), page, hasNextPage: found.hasNextPage };
}
