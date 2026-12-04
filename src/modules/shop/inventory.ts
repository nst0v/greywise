import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { changeCounter } from '@/lib/db/counters';
import { releasePromo } from '@/modules/payments/processing';
import { paymentTransaction, relationId } from '@/modules/payments/transaction';

import { ShopError } from './schema';

import type { ShopDb } from './transaction';
import type { Order, StockReservation } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export async function lockProducts(db: ShopDb, ids: number[]) {
  for (const id of [...new Set(ids)].sort((a, b) => a - b))
    await db.execute(sql`SELECT id FROM products WHERE id=${id} FOR UPDATE`);
}

async function lockOrderInventory(req: PayloadRequest, db: ShopDb, order: Order) {
  const skus = order.items.map((item) => item.sku).sort();
  const rows = await db.execute(
    sql`SELECT DISTINCT _parent_id AS id FROM products_variants WHERE sku IN (${sql.join(
      skus.map((sku) => sql`${sku}`),
      sql`, `,
    )}) ORDER BY _parent_id`,
  );
  const ids = rows.rows.flatMap((row) => (typeof row.id === 'number' ? [row.id] : []));
  await lockProducts(db, ids);
  for (const sku of skus)
    await db.execute(sql`SELECT id FROM products_variants WHERE sku=${sku} FOR UPDATE`);
  const docs: StockReservation[] = [];
  for (let page = 1; ; page++) {
    const result = await req.payload.find({
      collection: 'stockReservations',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 100,
      page,
      sort: 'sku',
      where: { order: { equals: order.id } },
    });
    docs.push(...result.docs);
    if (!result.hasNextPage) return { docs };
  }
}

export async function appendOrderStatus(
  req: PayloadRequest,
  order: Order,
  status: Order['status'],
  extra: Partial<Order> = {},
) {
  req.context.shopMutation = true;
  return req.payload.update({
    collection: 'orders',
    id: order.id,
    req,
    overrideAccess: true,
    depth: 0,
    data: {
      ...extra,
      status,
      timeline: [...(order.timeline ?? []), { status, at: new Date().toISOString() }],
    },
  });
}

async function releaseOrderPromo(req: PayloadRequest, order: Order) {
  if (!order.promo) return;
  const payment = (
    await req.payload.find({
      collection: 'payments',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { order: { equals: order.id } },
    })
  ).docs[0];
  if (payment) await releasePromo(req, payment);
  else await changeCounter(req, 'promoCodes', relationId(order.promo), 'usedCount', -1);
  await req.payload.update({
    collection: 'orders',
    id: order.id,
    req,
    overrideAccess: true,
    depth: 0,
    data: { promo: null },
  });
}

export async function releaseOrderReservations(
  req: PayloadRequest,
  db: ShopDb,
  order: Order,
  releaseDiscount = true,
) {
  req.context.shopMutation = true;
  const reservations = await lockOrderInventory(req, db, order);
  for (const reservation of reservations.docs) {
    if (reservation.state !== 'active') continue;
    await db.execute(
      sql`UPDATE products_variants SET reserved=reserved-${reservation.qty} WHERE sku=${reservation.sku} AND reserved>=${reservation.qty}`,
    );
    await req.payload.update({
      collection: 'stockReservations',
      id: reservation.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { state: 'released' },
    });
  }
  if (releaseDiscount) await releaseOrderPromo(req, order);
}

export async function settleOrderPayment(
  req: PayloadRequest,
  db: ShopDb,
  orderId: number,
  status: 'succeeded' | 'failed' | 'refunded',
): Promise<boolean> {
  req.context.shopMutation = true;
  await db.execute(sql`SELECT id FROM orders WHERE id=${orderId} FOR UPDATE`);
  const order = await req.payload.findByID({
    collection: 'orders',
    id: orderId,
    req,
    overrideAccess: true,
    depth: 0,
  });
  const reservations = await lockOrderInventory(req, db, order);
  if (status === 'failed') {
    if (order.status === 'pending') {
      await releaseOrderReservations(req, db, order, false);
      await appendOrderStatus(req, order, 'canceled');
    }
    return true;
  }
  if (status === 'refunded') {
    if (order.stockSettled && ['paid', 'packed', 'packing', 'canceled'].includes(order.status)) {
      for (const reservation of reservations.docs) {
        if (reservation.state !== 'consumed') continue;
        await db.execute(
          sql`UPDATE products_variants SET stock=stock+${reservation.qty} WHERE sku=${reservation.sku}`,
        );
        await req.payload.update({
          collection: 'stockReservations',
          id: reservation.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: { state: 'released' },
        });
      }
    }
    await releaseOrderReservations(req, db, order, false);
    if (order.status !== 'refunded') await appendOrderStatus(req, order, 'refunded');
    return true;
  }
  if (order.stockSettled && order.status !== 'canceled' && order.status !== 'refunded') return true;
  if (
    order.status !== 'pending' ||
    !order.reservationExpiresAt ||
    Date.parse(order.reservationExpiresAt) <= Date.now() ||
    reservations.docs.length !== order.items.length ||
    reservations.docs.some((row) => row.state !== 'active')
  ) {
    if (order.status === 'pending') {
      await releaseOrderReservations(req, db, order, false);
      await appendOrderStatus(req, order, 'canceled');
    }
    return false;
  }
  for (const reservation of reservations.docs) {
    const updated = await db.execute(
      sql`UPDATE products_variants SET stock=stock-${reservation.qty}, reserved=reserved-${reservation.qty} WHERE sku=${reservation.sku} AND stock>=${reservation.qty} AND reserved>=${reservation.qty} RETURNING id`,
    );
    if (updated.rows.length !== 1) throw new ShopError('stock', 409);
    await req.payload.update({
      collection: 'stockReservations',
      id: reservation.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { state: 'consumed' },
    });
  }
  await appendOrderStatus(req, order, 'paid', { stockSettled: true });
  if (order.cart)
    await req.payload.update({
      collection: 'carts',
      id: relationId(order.cart),
      req,
      overrideAccess: true,
      depth: 0,
      data: { items: [] },
    });
  return true;
}

export async function releaseExpiredReservations(payload: Payload, now = new Date()) {
  let after = 0;
  for (;;) {
    const orders = await payload.find({
      collection: 'orders',
      overrideAccess: true,
      depth: 0,
      limit: 50,
      sort: 'id',
      where: {
        id: { greater_than: after },
        status: { equals: 'pending' },
        reservationExpiresAt: { less_than_equal: now.toISOString() },
      },
    });
    for (const initial of orders.docs) {
      after = initial.id;
      await paymentTransaction(payload, relationId(initial.user), async (req, db) => {
        await db.execute(sql`SELECT id FROM orders WHERE id=${initial.id} FOR UPDATE`);
        const order = await payload.findByID({
          collection: 'orders',
          id: initial.id,
          req,
          overrideAccess: true,
          depth: 0,
        });
        if (
          order.status !== 'pending' ||
          !order.reservationExpiresAt ||
          Date.parse(order.reservationExpiresAt) > now.getTime()
        )
          return;
        await releaseOrderReservations(req, db, order);
        await appendOrderStatus(req, order, 'canceled');
      });
    }
    if (!orders.hasNextPage) break;
  }
}
