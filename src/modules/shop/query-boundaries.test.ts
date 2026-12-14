import { PgDialect } from '@payloadcms/db-postgres/drizzle/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({
  auth: vi.fn(),
  find: vi.fn<(input: Record<string, unknown>) => Promise<unknown>>(),
  execute: vi.fn<(query: SQL) => Promise<{ rows: unknown[] }>>(),
  cart: vi.fn(),
  user: null as Record<string, unknown> | null,
  level: 0,
  checkout: false,
  statements: [] as { sql: string; params: unknown[] }[],
}));
vi.mock('@/lib/payload', () => ({
  getPayloadClient: async () => ({
    auth: io.auth,
    find: io.find,
    db: { drizzle: { execute: io.execute } },
  }),
}));
vi.mock('payload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('payload')>()),
  createLocalReq: async (
    { user, req }: { user?: unknown; req: { headers: Headers } },
    payload: unknown,
  ) => ({ user, payload, headers: req.headers, context: {} }),
}));
vi.mock('@/modules/entitlements', () => ({
  getLevel: async (req: { user?: unknown }) => (req.user ? io.level : 0),
}));
vi.mock('./cart', () => ({ getCart: io.cart }));
vi.mock('@/config/features', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/features')>();
  return {
    ...actual,
    isEnabled: (feature: string) => (feature === 'shopCheckout' ? io.checkout : true),
  };
});

import { shopCatalogHref } from './catalog-filters';
import {
  getShopCart,
  getShopCatalog,
  getShopOrder,
  getShopOrders,
  getShopProduct,
  projectShopProducts,
  shopViewer,
  toShopCart,
} from './queries';

import type { Product } from '@/payload-types';
import type { SQL } from '@payloadcms/db-postgres/drizzle';
import type { PayloadRequest } from 'payload';

type Data = Record<string, unknown>;
const photo = { id: 8, filename: 'public.webp', alt: 'Бумага' };
const privatePhoto = { id: 9, filename: 'secret.webp', url: '/api/privateMedia/file/secret.webp' };
const product = (id: number, extra: Data = {}) => ({
  id,
  slug: `object-${id}`,
  title: `Вещь ${id}`,
  description: 'Бумага',
  category: 4,
  images: [photo],
  prices: [{ currency: 'EUR', amount: 1200 }],
  variants: [{ sku: `SKU-${id}`, size: 'M', color: 'Бумага', stock: 10, reserved: 3 }],
  ...extra,
});
const result = (docs: Data[], extra: Data = {}) => ({
  docs,
  totalDocs: docs.length,
  hasNextPage: false,
  ...extra,
});
const req = () =>
  ({ payload: { db: { drizzle: { execute: io.execute } } } }) as unknown as PayloadRequest;
const dialect = new PgDialect();
const cart = {
  id: 88,
  currency: 'EUR' as const,
  subtotal: 2400,
  items: [
    {
      productId: 7,
      slug: 'object-7',
      sku: 'SKU-7',
      title: 'Вещь',
      qty: 2,
      unitPrice: 1200,
      previousPrice: 1000,
      priceChanged: true,
      available: 3,
      maxQty: 3,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  io.user = null;
  io.level = 0;
  io.checkout = false;
  io.statements = [];
  io.auth.mockImplementation(async () => ({ user: io.user }));
  io.find.mockImplementation(async ({ collection }) =>
    result(collection === 'productCategories' ? [{ id: 4, title: 'Бумага', slug: 'paper' }] : []),
  );
  io.cart.mockResolvedValue(cart);
  io.execute.mockImplementation(async (query) => {
    const compiled = dialect.sqlToQuery(query);
    io.statements.push({ sql: compiled.sql, params: compiled.params });
    if (compiled.sql.includes('greatest')) return { rows: [{ sku: 'SKU-7', available: '7' }] };
    if (compiled.sql.includes('SELECT DISTINCT')) return { rows: [{ size: 'M' }] };
    return { rows: [{ ids: [], total: 0 }] };
  });
});

describe('shop public projections and stock safety', () => {
  it('does no stock query for an empty product list', async () => {
    expect(await projectShopProducts(req(), [])).toEqual([]);
    expect(io.execute).not.toHaveBeenCalled();
  });
  it('caps image entries, projects only public fields and uses nonnegative database availability', async () => {
    io.execute.mockImplementation(async () => ({
      rows: [
        { sku: 'named', available: '4' },
        { sku: 'negative', available: -2 },
      ],
    }));
    const projected = await projectShopProducts(req(), [
      product(7, {
        category: { id: 4, secret: 'private-note' },
        images: [privatePhoto, ...Array.from({ length: 10 }, () => photo)],
        prices: [
          { currency: 'EUR', amount: 1200, vipAmount: 1000 },
          { currency: 'UAH', amount: 50000, vipAmount: null },
        ],
        variants: [
          { sku: 'named', options: [{ value: 'Папір' }, { value: 'Олива' }], maxPerOrder: 2 },
          { sku: 'unavailable', size: 'S', color: 'Бумага' },
          { sku: 'fallback' },
          { sku: 'negative' },
        ],
        isDrop: true,
        dropAt: '2040-01-01',
        vipEarlyAccessMinutes: 30,
        maxPerPerson: 2,
        sizeGuide: 'Размер',
        shippingInfo: 'Срок',
        ownerEmail: 'private@example.invalid',
        internalNotes: 'private-note',
      }),
      product(8, { category: null, images: null }),
    ] as unknown as Product[]);
    expect(projected[0]?.images).toHaveLength(7);
    expect(projected[0]?.categoryId).toBe(4);
    expect(projected[1]).toMatchObject({
      categoryId: 0,
      images: [],
      isDrop: false,
      maxPerPerson: 5,
    });
    expect(projected[0]?.variants.map((variant) => variant.label)).toEqual([
      'Папір · Олива',
      'S · Бумага',
      'fallback',
      'negative',
    ]);
    expect(projected[0]?.variants.map((variant) => variant.available)).toEqual([4, 0, 0, 0]);
    expect(projected[0]?.variants[1]?.maxPerOrder).toBe(5);
    expect(projected[0]?.prices[1]?.vipAmount).toBeUndefined();
    const serialized = JSON.stringify(projected);
    for (const secret of ['secret.webp', 'private@example', 'private-note', 'stock', 'reserved'])
      expect(serialized).not.toContain(secret);
  });
});

describe('shop viewer and cart ownership', () => {
  it.each(['bannedAt', 'deletedAt', 'anonymizedAt'])(
    'treats a %s account as a guest despite the cookie',
    async (field) => {
      io.user = { id: 12, roles: ['fan'], [field]: '2040-01-01' };
      io.level = 3;
      const viewer = await shopViewer(new Headers({ cookie: 'payload-token=synthetic' }));
      expect(viewer.user).toBeNull();
      expect(viewer.level).toBe(0);
    },
  );
  it('passes only the current authenticated owner and validated cart capability to cart reads', async () => {
    io.user = { id: 12, currency: 'UAH', roles: ['fan'] };
    const token = 'a'.repeat(43);
    const output = await getShopCart(
      'uk',
      new Headers({ cookie: `unrelated=secret; greywiese-cart=${token}` }),
    );
    expect(io.cart.mock.calls[0]?.slice(1)).toEqual([io.user, token, 'UAH', 'uk']);
    expect(output.user).toBe(true);
    expect(output.cart.items[0]).toMatchObject({
      slug: 'object-7',
      previousUnitPrice: 1000,
      maxPerOrder: 3,
    });
    expect(toShopCart(cart)).toEqual(output.cart);
    io.user = null;
    await getShopCart('ru', new Headers({ cookie: 'greywiese-cart=invalid' }), 'EUR');
    expect(io.cart.mock.calls[1]?.slice(1)).toEqual([null, '', 'EUR', 'ru']);
  });
});

describe('shop catalog filters and pagination', () => {
  it('returns an empty guest catalog using EUR and safe defaults for invalid optional filters', async () => {
    const catalog = await getShopCatalog('ru', new Headers(), {
      category: '',
      min: '',
      max: -1,
      sort: 'injected',
      page: 'wrong',
      inStock: 'no',
      currency: 'USD',
    });
    expect(catalog).toMatchObject({
      products: [],
      total: 0,
      filters: { currency: 'EUR', sort: 'newest', inStock: false },
      currency: 'EUR',
      vip: false,
      page: 1,
      hasNextPage: false,
      sizes: ['M'],
    });
    const query = io.statements.find((statement) =>
      statement.sql.includes('ORDER BY p.created_at'),
    );
    expect(query).toBeDefined();
    expect(query?.params).toContain('EUR');
    expect(query?.sql).not.toContain('injected');
    expect(query?.sql).toContain("p._status='published'");
    expect(query?.sql).toContain('p.deleted_at IS NULL');
    expect(query?.sql).not.toContain('v.stock>v.reserved');
    expect(shopCatalogHref('ru', catalog.filters)).toBe('/ru/shop?currency=EUR');
  });
  it('resolves a category slug and round-trips the applied filters, including zero and decimal prices', async () => {
    io.user = { id: 12, roles: ['fan'], currency: 'UAH' };
    const { filters } = await getShopCatalog('uk', new Headers(), {
      category: 'paper',
      size: 'ONE SIZE',
      min: '0',
      max: '12,30',
      inStock: 'on',
      sort: 'priceDesc',
      page: '2',
      extra: 'ignore',
    });
    expect(filters).toEqual({
      category: '4',
      size: 'ONE SIZE',
      min: 0,
      max: 12.3,
      inStock: true,
      sort: 'priceDesc',
      currency: 'UAH',
    });
    const href = shopCatalogHref('uk', filters, 3);
    expect(href).toBe(
      '/uk/shop?category=4&size=ONE+SIZE&min=0&max=12.3&inStock=1&sort=priceDesc&currency=UAH&page=3',
    );
    const parsed = Object.fromEntries(new URL(href, 'https://example.invalid').searchParams);
    const next = await getShopCatalog('uk', new Headers(), parsed);
    expect(next.filters).toEqual(filters);
    expect(next.page).toBe(3);
    expect(shopCatalogHref('uk', filters)).not.toContain('page=');
  });
  it('ignores repeated fields, invalid prices and oversized category IDs without throwing', async () => {
    const { filters, page } = await getShopCatalog('ru', new Headers(), {
      size: ['M', 'S'],
      min: '0.005',
      max: ['12'],
      inStock: '0',
      category: '99999999999999999999',
      page: ['9'],
    });
    expect(page).toBe(1);
    expect(shopCatalogHref('ru', filters)).toBe('/ru/shop?currency=EUR');
  });
  it('returns the full filtered count even when the requested page is empty', async () => {
    io.execute.mockResolvedValueOnce({ rows: [{ ids: [], total: 10 }] });
    const catalog = await getShopCatalog('uk', new Headers(), { category: 'paper', page: 2 });
    expect(catalog).toMatchObject({ products: [], total: 10, page: 2, hasNextPage: false });
    expect(io.find).toHaveBeenCalledOnce();
  });
  it('orders clothing sizes before numeric sizes and keeps ONE SIZE last', async () => {
    io.execute.mockResolvedValueOnce({ rows: [{ ids: [], total: 0 }] }).mockResolvedValueOnce({
      rows: ['10', 'L', 'M', 'ONE SIZE', 'XS', '2', 'S', 'XL', ''].map((size) => ({ size })),
    });
    const catalog = await getShopCatalog('uk', new Headers(), {});
    expect(catalog.sizes).toEqual(['XS', 'S', 'M', 'L', 'XL', '2', '10', 'ONE SIZE']);
  });
  it.each([
    ['priceAsc', 'ASC'],
    ['priceDesc', 'DESC'],
  ] as const)(
    'uses bound slug/size filters and prices for %s without injecting SQL',
    async (sort, direction) => {
      io.user = { id: 12, roles: ['fan', 'vip'], currency: 'UAH' };
      io.level = 2;
      const category = "paper'); DROP TABLE products; --";
      await getShopCatalog('uk', new Headers(), {
        category,
        size: 'M',
        min: '1.23',
        max: '9.87',
        inStock: 'true',
        sort,
        page: 2,
      });
      const query = io.statements.find((statement) => statement.sql.includes('SELECT p.id'));
      expect(query?.sql).toContain(`ORDER BY price ${direction}`);
      expect(query?.sql).toContain('coalesce(pr.vip_amount,pr.amount)');
      expect(query?.sql).toContain('v.stock>v.reserved');
      expect(query?.sql).not.toContain(category);
      expect(query?.params).toEqual(
        expect.arrayContaining(['UAH', 'uk', category, 'M', 123, 987, 12, 2]),
      );
    },
  );
  it('uses a numeric category, bounds the page and retains database rank after a twelve-item Payload read', async () => {
    io.execute.mockImplementation(async (query) => {
      const compiled = dialect.sqlToQuery(query);
      io.statements.push(compiled);
      if (compiled.sql.includes('greatest')) return { rows: [] };
      if (compiled.sql.includes('SELECT DISTINCT')) return { rows: [] };
      return { rows: [{ ids: Array.from({ length: 12 }, (_, index) => index + 1), total: 27 }] };
    });
    io.find.mockImplementation(async ({ collection }) =>
      result(
        collection === 'products'
          ? Array.from({ length: 12 }, (_, index) => product(12 - index))
          : [],
      ),
    );
    const catalog = await getShopCatalog('ru', new Headers(), {
      category: 4,
      page: 1001,
      currency: 'RUB',
      sort: 'priceAsc',
    });
    expect(catalog).toMatchObject({
      currency: 'RUB',
      page: 1,
      hasNextPage: true,
      total: 27,
      filters: { category: '4' },
    });
    expect(catalog.products.map((item) => item.id)).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    );
    const read = io.find.mock.calls.find(([query]) => query.collection === 'products')?.[0];
    expect(read).toMatchObject({
      overrideAccess: false,
      limit: 12,
      where: { id: { in: Array.from({ length: 12 }, (_, index) => index + 1) } },
    });
    expect(io.statements[0]?.sql).toContain('p.category_id=');
  });
});

describe('shop detail and private order boundaries', () => {
  it.each([4, { id: 4 }])(
    'loads related products with user access rules for category %j',
    async (category) => {
      io.user = { id: 12, roles: ['fan'], currency: 'UAH' };
      io.find
        .mockResolvedValueOnce(result([product(7, { category })]))
        .mockResolvedValueOnce(result([product(8)]));
      const detail = await getShopProduct('uk', new Headers(), 'object-7');
      expect(detail).toMatchObject({
        currency: 'UAH',
        vip: false,
        product: { id: 7 },
        related: [{ id: 8 }],
      });
      expect(io.find.mock.calls[0]?.[0]).toMatchObject({
        overrideAccess: false,
        where: {
          slug: { equals: 'object-7' },
          isActive: { equals: true },
          _status: { equals: 'published' },
        },
      });
      expect(io.find.mock.calls[1]?.[0]).toMatchObject({
        overrideAccess: false,
        where: { category: { equals: 4 }, id: { not_equals: 7 } },
      });
    },
  );
  it('returns null for an unavailable product without querying related records', async () => {
    expect(await getShopProduct('ru', new Headers(), 'missing')).toBeNull();
    expect(io.find).toHaveBeenCalledOnce();
  });
  it('keeps disabled checkout and guest order reads empty without reading the orders collection', async () => {
    expect(await getShopOrder('ru', new Headers(), 7)).toBeNull();
    expect(io.auth).not.toHaveBeenCalled();
    io.checkout = true;
    expect(await getShopOrder('ru', new Headers(), 7)).toBeNull();
    expect(await getShopOrders('uk', new Headers(), 3)).toEqual({
      orders: [],
      page: 3,
      hasNextPage: false,
    });
    expect(io.find).not.toHaveBeenCalled();
  });
  it('binds order ids and pages to the current owner and validates timeline states', async () => {
    io.checkout = true;
    io.user = { id: 12, roles: ['fan'] };
    io.find.mockResolvedValueOnce(
      result([{ id: 7, timeline: [{ status: 'paid', at: '2040-01-01' }], trackingNumber: null }]),
    );
    expect(await getShopOrder('ru', new Headers(), 7)).toMatchObject({
      id: 7,
      trackingNumber: undefined,
      timeline: [{ status: 'paid' }],
    });
    expect(io.find.mock.calls[0]?.[0]).toMatchObject({
      overrideAccess: false,
      where: { id: { equals: 7 }, user: { equals: 12 } },
    });
    io.find.mockResolvedValueOnce(
      result([{ id: 7, trackingNumber: 'TRACK-EXAMPLE' }], { hasNextPage: true }),
    );
    expect(await getShopOrders('uk', new Headers(), 2)).toMatchObject({
      page: 2,
      hasNextPage: true,
      orders: [{ timeline: [], trackingNumber: 'TRACK-EXAMPLE' }],
    });
    expect(io.find.mock.calls[1]?.[0]).toMatchObject({
      overrideAccess: false,
      page: 2,
      limit: 20,
      where: { user: { equals: 12 } },
    });
    await expect(getShopOrders('uk', new Headers(), 10001)).rejects.toThrow();
    io.find.mockResolvedValueOnce(
      result([{ id: 8, timeline: [{ status: 'injected', at: '2040-01-01' }] }]),
    );
    await expect(getShopOrder('ru', new Headers(), 8)).rejects.toThrow();
    io.find.mockResolvedValueOnce(result([]));
    expect(await getShopOrder('ru', new Headers(), 999)).toBeNull();
  });
});
