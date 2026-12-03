import 'server-only';

import { createHash } from 'node:crypto';

import { env } from '@/lib/env';

import { paymentManager } from './provider';
import { paymentMetadataSchema } from './schema';
import { addBillingPeriod } from './state';
import { paymentTransaction, relationId } from './transaction';
import { storeVerifiedEvent } from './webhooks';

import type { PaymentMetadata } from './schema';
import type { NormalizedPaymentEvent } from './types';
import type { Payload } from 'payload';

export async function renewSubscription(
  payload: Payload,
  subscriptionId: number,
  periodEnd: string,
  simulate?: 'succeeded' | 'failed',
) {
  const initial = await payload.findByID({
    collection: 'subscriptions',
    id: subscriptionId,
    overrideAccess: true,
    depth: 0,
  });
  const preparation = await paymentTransaction(payload, relationId(initial.user), async (req) => {
    const sub = await payload.findByID({
      collection: 'subscriptions',
      id: subscriptionId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    const due = sub.pauseUntil ?? sub.currentPeriodEnd;
    if (
      !due ||
      due !== periodEnd ||
      (!simulate && Date.parse(due) > Date.now()) ||
      !['active', 'pastDue'].includes(sub.status) ||
      (sub.status === 'pastDue' && !(Date.parse(sub.graceEndsAt ?? '') > Date.now())) ||
      sub.cancelAtPeriodEnd ||
      sub.providerSubscriptionId?.startsWith('gift:')
    )
      return null;
    if (simulate && (sub.provider !== 'fake' || env.PAYMENTS_MODE !== 'test'))
      throw new Error('Fake renewal requires test payments');
    const planId = sub.nextPlan ? relationId(sub.nextPlan) : relationId(sub.plan);
    const interval = sub.nextInterval ?? sub.interval;
    const plan = await payload.findByID({
      collection: 'plans',
      id: planId,
      req,
      overrideAccess: true,
      depth: 0,
    });
    const price = plan.prices.find(
      (row) => row.currency === sub.currency && row.interval === interval,
    );
    if (!plan.isActive || !price) throw new Error('Renewal plan price unavailable');
    const idempotencyKey = createHash('sha256').update(`renew:${sub.id}:${due}`).digest('hex');
    const existing = (
      await payload.find({
        collection: 'payments',
        req,
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { idempotencyKey: { equals: idempotencyKey } },
      })
    ).docs[0];
    const user = await payload.findByID({
      collection: 'users',
      id: relationId(sub.user),
      req,
      overrideAccess: true,
      depth: 0,
    });
    if (user.bannedAt || user.deletedAt || user.anonymizedAt) return null;
    const metadata: PaymentMetadata = {
      kind: 'subscription',
      productId: planId,
      interval,
      locale: user.locale ?? 'ru',
      title: plan.name,
      baseAmount: price.amount,
      gift: false,
      billingDue: due,
      periodStart:
        simulate === 'failed'
          ? new Date().toISOString()
          : simulate === 'succeeded'
            ? (sub.currentPeriodStart ?? new Date().toISOString())
            : due,
      periodEnd: addBillingPeriod(due, interval),
    };
    const payment =
      existing ??
      (await payload.create({
        collection: 'payments',
        req,
        overrideAccess: true,
        depth: 0,
        data: {
          user: user.id,
          subscription: sub.id,
          provider: sub.provider,
          idempotencyKey,
          intentKey: `renew:${sub.id}:${due}`,
          status: 'pending',
          amount: price.amount,
          currency: sub.currency,
          payload: metadata,
          expiresAt: new Date(Date.parse(due) + 3 * 86_400_000).toISOString(),
        },
      }));
    return { payment, sub, user };
  });
  if (!preparation) return null;
  const { payment, sub, user } = preparation;
  if (payment.status !== 'pending') return payment.id;
  const meta = paymentMetadataSchema.parse(payment.payload);
  let event: NormalizedPaymentEvent | undefined;
  let providerPaymentId: string;
  if (simulate || !sub.paymentMethodId) {
    providerPaymentId = `renewal_${payment.id}`;
    event = {
      provider: payment.provider,
      eventId: `renewal_${payment.id}_${simulate ?? 'failed'}`,
      paymentId: payment.id,
      providerPaymentId,
      amount: payment.amount,
      currency: payment.currency,
      status: simulate ?? 'failed',
      ...(simulate === 'succeeded' ? { paymentMethodId: `fake_method_${user.id}` } : {}),
    };
  } else {
    const result = await paymentManager.get(sub.provider).createSubscription({
      paymentId: payment.id,
      idempotencyKey: payment.idempotencyKey,
      amount: payment.amount,
      currency: payment.currency,
      description: meta.title.slice(0, 128),
      returnUrl: `${env.NEXT_PUBLIC_SITE_URL}/${meta.locale}/account/billing`,
      customerEmail: user.email,
      recurring: true,
      paymentMethodId: sub.paymentMethodId,
    });
    providerPaymentId = result.providerPaymentId;
    event = result.event;
  }
  await payload.update({
    collection: 'payments',
    id: payment.id,
    overrideAccess: true,
    depth: 0,
    data: { providerPaymentId },
  });
  if (event) await storeVerifiedEvent(payload, event, { source: 'recurring-api', event });
  return payment.id;
}
