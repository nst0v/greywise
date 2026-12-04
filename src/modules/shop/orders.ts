import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { hasRole } from '@/access';
import { isEnabled } from '@/config/features';
import { paymentTransaction, relationId } from '@/modules/payments/transaction';

import { appendOrderStatus, releaseOrderReservations } from './inventory';
import { ShopError } from './schema';

import type { Order, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

const orderInput = z.object({ orderId: z.number().int().positive() }).strict();
const statusInput = orderInput.extend({
  status: z.enum(['packed', 'shipped', 'delivered', 'refunded']),
  trackingNumber: z.string().trim().min(1).max(200).optional(),
});

async function queueOrderRefund(req: PayloadRequest, order: Order) {
  const payment = (
    await req.payload.find({
      collection: 'payments',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { order: { equals: order.id }, status: { equals: 'succeeded' } },
    })
  ).docs[0];
  if (!payment) throw new ShopError('conflict', 409);
  await req.payload.jobs.queue({
    task: 'payment-refund',
    input: { paymentId: payment.id },
    req,
    overrideAccess: true,
  });
}

export async function cancelOrder(payload: Payload, user: User, raw: unknown) {
  if (!isEnabled('shopCheckout')) throw new ShopError('disabled', 404);
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  return paymentTransaction(payload, user, async (req, db) => {
    await db.execute(sql`SELECT id FROM orders WHERE id=${parsed.data.orderId} FOR UPDATE`);
    const order = await payload.findByID({
      collection: 'orders',
      id: parsed.data.orderId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (relationId(order.user) !== user.id && !hasRole(user, ['admin', 'artist']))
      throw new ShopError('missing', 404);
    if (order.status === 'canceled' || order.status === 'refunded') return { ok: true as const };
    if (!['pending', 'paid'].includes(order.status)) throw new ShopError('conflict', 409);
    if (order.status === 'pending') await releaseOrderReservations(req, db, order);
    else await queueOrderRefund(req, order);
    await appendOrderStatus(req, order, 'canceled');
    return { ok: true as const };
  });
}

export async function updateOrderStatus(payload: Payload, user: User, raw: unknown) {
  if (!hasRole(user, ['admin', 'artist'])) throw new ShopError('missing', 404);
  const parsed = statusInput.safeParse(raw);
  if (!parsed.success) throw new ShopError('validation');
  const input = parsed.data;
  const initial = await payload.findByID({
    collection: 'orders',
    id: input.orderId,
    user,
    overrideAccess: false,
    depth: 0,
  });
  return paymentTransaction(payload, relationId(initial.user), async (req, db) => {
    await db.execute(sql`SELECT id FROM orders WHERE id=${input.orderId} FOR UPDATE`);
    const order = await payload.findByID({
      collection: 'orders',
      id: input.orderId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (order.status === input.status) return { ok: true as const };
    if (input.status === 'refunded') {
      if (
        !['paid', 'packed', 'packing', 'shipped', 'delivered', 'completed'].includes(order.status)
      )
        throw new ShopError('conflict', 409);
      await queueOrderRefund(req, order);
    } else {
      const allowed = { packed: ['paid'], shipped: ['packed', 'packing'], delivered: ['shipped'] };
      if (
        !allowed[input.status].includes(order.status) ||
        (input.status === 'shipped' && !input.trackingNumber && !order.trackingNumber)
      )
        throw new ShopError('conflict', 409);
      await appendOrderStatus(
        req,
        order,
        input.status,
        input.trackingNumber ? { trackingNumber: input.trackingNumber } : {},
      );
    }
    return { ok: true as const };
  });
}
