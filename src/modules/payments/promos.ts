import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { changeCounter } from '@/lib/db/counters';

import { PaymentError } from './schema';

import type { Currency } from '@/i18n/config';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { PayloadRequest } from 'payload';

export async function reservePromo(
  req: PayloadRequest,
  db: Pick<PostgresAdapter['drizzle'], 'execute'>,
  code: string,
  amount: number,
  currency: Currency,
  planId?: number,
) {
  const promo = await quotePromo(req, code, amount, currency, planId, db);
  await changeCounter(req, 'promoCodes', promo.promoId, 'usedCount', 1);
  return promo;
}

export async function quotePromo(
  req: PayloadRequest,
  code: string,
  amount: number,
  currency: Currency,
  planId?: number,
  db?: Pick<PostgresAdapter['drizzle'], 'execute'>,
) {
  const found = await req.payload.find({
    collection: 'promoCodes',
    req,
    overrideAccess: true,
    depth: 0,
    limit: 2,
    where: { or: [{ code: { equals: code } }, { code: { equals: code.toUpperCase() } }] },
  });
  const id = found.docs[0]?.id;
  if (!id || found.docs.length > 1) throw new PaymentError('promo');
  if (db) await db.execute(sql`SELECT id FROM promo_codes WHERE id=${id} FOR UPDATE`);
  const promo = await req.payload.findByID({
    collection: 'promoCodes',
    id,
    req,
    overrideAccess: true,
    depth: 0,
  });
  const now = Date.now();
  if (
    (promo.startsAt && Date.parse(promo.startsAt) > now) ||
    (promo.endsAt && Date.parse(promo.endsAt) <= now) ||
    (promo.maxUses && (promo.usedCount ?? 0) >= promo.maxUses) ||
    (promo.plan && (typeof promo.plan === 'number' ? promo.plan : promo.plan.id) !== planId) ||
    (promo.type === 'amount' && promo.currency !== currency)
  )
    throw new PaymentError('promo');
  const discount =
    promo.type === 'percent'
      ? Number((BigInt(amount) * BigInt(promo.value)) / 100n)
      : Math.min(amount, promo.value);
  return { promoId: id, amount: amount - discount };
}
