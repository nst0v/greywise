import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { isEditor } from '@/access';
import { AuthError } from '@/modules/auth/errors';
import { paymentTransaction } from '@/modules/payments/transaction';

import type { Locale } from '@/i18n/config';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const adjustmentSchema = z.object({
  sku: z.string().trim().min(1).max(200),
  delta: z
    .number()
    .int()
    .safe()
    .refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(1000),
});

export function assertShopEditor(user: User) {
  if (!isEditor(user)) throw new AuthError('forbidden', 403);
}

export async function adjustStock(payload: Payload, user: User, raw: unknown) {
  assertShopEditor(user);
  const parsed = adjustmentSchema.safeParse(raw);
  if (!parsed.success) throw new AuthError('validation');
  const { sku, delta, reason } = parsed.data;
  return paymentTransaction(payload, user, async (req, db) => {
    if (!isEditor(req.user)) throw new AuthError('forbidden', 403);
    req.context.shopMutation = true;
    const found = await db.execute(
      sql`SELECT _parent_id AS product FROM products_variants WHERE sku=${sku}`,
    );
    const productId = z.coerce.number().int().positive().safeParse(found.rows[0]?.product);
    if (!productId.success) throw new AuthError('forbidden', 404);
    await db.execute(sql`SELECT id FROM products WHERE id=${productId.data} FOR UPDATE`);
    const changed = await db.execute(
      sql`UPDATE products_variants SET stock=stock+${delta} WHERE sku=${sku} AND stock+${delta} BETWEEN reserved AND 9007199254740991 RETURNING stock`,
    );
    const stock = z.coerce.number().int().nonnegative().safe().safeParse(changed.rows[0]?.stock);
    if (!stock.success) throw new AuthError('validation', 409);
    await payload.create({
      collection: 'stockAdjustments',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        product: productId.data,
        sku,
        delta,
        reason,
        actor: user.id,
        beforeStock: stock.data - delta,
        afterStock: stock.data,
      },
    });
    return { ok: true as const, stock: stock.data };
  });
}

export async function getShopAdminData(payload: Payload, user: User, locale: Locale, page = 1) {
  assertShopEditor(user);
  const safePage = z.number().int().min(1).max(10000).parse(page);
  const [products, orders, lowStock] = await Promise.all([
    payload.find({
      collection: 'products',
      user,
      overrideAccess: false,
      locale,
      depth: 0,
      page: safePage,
      limit: 20,
      sort: '-updatedAt',
    }),
    payload.find({
      collection: 'orders',
      user,
      overrideAccess: false,
      locale,
      depth: 0,
      page: safePage,
      limit: 20,
      sort: '-createdAt',
    }),
    payload.db.drizzle.execute(
      sql`SELECT v.sku, v.stock, v.reserved, v._parent_id AS "productId" FROM products_variants v JOIN products p ON p.id=v._parent_id WHERE p.deleted_at IS NULL AND p.is_active=true AND v.stock-v.reserved<=3 ORDER BY v.stock-v.reserved, v.sku LIMIT 50`,
    ),
  ]);
  return {
    products: products.docs,
    orders: orders.docs,
    lowStock: z
      .array(
        z.object({
          sku: z.string(),
          stock: z.coerce.number(),
          reserved: z.coerce.number(),
          productId: z.coerce.number(),
        }),
      )
      .parse(lowStock.rows),
    page: safePage,
    hasNextPage: products.hasNextPage || orders.hasNextPage,
  };
}
