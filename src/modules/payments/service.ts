import 'server-only';

import { sql } from '@payloadcms/db-postgres';
import { z } from 'zod';

import { hasRole } from '@/access';
import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { requireUser } from '@/modules/auth/guards';

import { startCheckout } from './checkout';
import { applySubscriptionTransition } from './processing';
import { paymentManager } from './provider';
import { FakeProvider } from './providers/fake';
import { refundPayment } from './refunds';
import { renewSubscription } from './renewals';
import { PaymentError, subscriptionInput } from './schema';
import { addBillingPeriod } from './state';
import { paymentTransaction, relationId } from './transaction';
import { storeVerifiedEvent } from './webhooks';

import type { User } from '@/payload-types';
import type { Payload } from 'payload';

const simulationSchema = z
  .object({
    paymentId: z.number().int().positive(),
    status: z.enum(['succeeded', 'failed', 'pending', 'refunded']),
    eventId: z.string().min(1).max(200).optional(),
  })
  .strict();
const changePlanSchema = subscriptionInput.extend({
  planId: z.number().int().positive(),
  interval: z.enum(['month', 'year']),
});
const renewalSchema = subscriptionInput.extend({ status: z.enum(['succeeded', 'failed']) });

export async function runWebhookJob(payload: Payload, eventId: number) {
  const result = await payload.db.drizzle.execute(
    sql`SELECT id FROM payload_jobs WHERE task_slug='payment-webhook' AND input->>'eventId'=${String(eventId)} ORDER BY id DESC LIMIT 1`,
  );
  const job = z.object({ id: z.coerce.number().int().positive() }).safeParse(result.rows[0]);
  if (job.success) await payload.jobs.runByID({ id: job.data.id, overrideAccess: true });
}

export async function simulatePayment(payload: Payload, user: User, input: unknown) {
  const parsed = simulationSchema.safeParse(input);
  if (!parsed.success) throw new PaymentError('validation');
  if (env.PAYMENTS_MODE !== 'test') throw new PaymentError('disabled', 404);
  const payment = await payload.findByID({
    collection: 'payments',
    id: parsed.data.paymentId,
    overrideAccess: false,
    user,
    depth: 0,
  });
  if (
    relationId(payment.user) !== user.id ||
    payment.provider !== 'fake' ||
    !payment.providerPaymentId
  )
    throw new PaymentError('missing', 404);
  if (payment.order && (!isEnabled('shop') || !isEnabled('shopCheckout')))
    throw new PaymentError('disabled', 404);
  const event = {
    eventId: `simulate_${payment.id}_${parsed.data.status}${parsed.data.eventId ? `_${parsed.data.eventId}` : ''}`,
    provider: 'fake' as const,
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    status: parsed.data.status,
    amount: payment.amount,
    currency: payment.currency,
    paymentMethodId: `fake_method_${user.id}`,
  };
  const fake = new FakeProvider(env.PAYLOAD_SECRET);
  const signed = fake.signWebhook(event);
  const verified = await fake.parseWebhook(
    new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/webhooks/payments/fake`, {
      method: 'POST',
      ...signed,
    }),
  );
  const stored = await storeVerifiedEvent(payload, verified, event);
  await runWebhookJob(payload, stored.eventId);
  const current = await payload.findByID({
    collection: 'payments',
    id: payment.id,
    overrideAccess: false,
    user,
    depth: 0,
  });
  const locale = user.locale ?? 'ru';
  return {
    ok: true as const,
    paymentId: payment.id,
    url: `/${locale}/checkout/${current.status === 'succeeded' ? 'success' : current.status === 'pending' ? 'pending' : 'failed'}?payment=${payment.id}`,
  };
}

export async function runPaymentAction(action: string, input: unknown, headers: Headers) {
  const { payload, user } = await requireUser(headers);
  if (action === 'checkout') return startCheckout(payload, user, input);
  if (action === 'simulate') return simulatePayment(payload, user, input);
  if (action === 'simulate-renewal') {
    const parsed = renewalSchema.safeParse(input);
    if (!parsed.success) throw new PaymentError('validation');
    const sub = await payload.findByID({
      collection: 'subscriptions',
      id: parsed.data.subscriptionId,
      overrideAccess: false,
      user,
      depth: 0,
    });
    if (
      relationId(sub.user) !== user.id ||
      sub.provider !== 'fake' ||
      env.PAYMENTS_MODE !== 'test' ||
      !sub.currentPeriodEnd
    )
      throw new PaymentError('missing', 404);
    const paymentId = await renewSubscription(
      payload,
      sub.id,
      sub.pauseUntil ?? sub.currentPeriodEnd,
      parsed.data.status,
    );
    if (paymentId) {
      const events = await payload.find({
        collection: 'webhookEvents',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        sort: '-id',
        where: {
          provider: { equals: 'fake' },
          eventId: { equals: `renewal_${paymentId}_${parsed.data.status}` },
        },
      });
      if (events.docs[0]) await runWebhookJob(payload, events.docs[0].id);
    }
    return { ok: true as const, paymentId };
  }
  if (action === 'redeem-gift') {
    const parsed = z
      .object({ code: z.string().trim().min(8).max(100) })
      .strict()
      .safeParse(input);
    if (!parsed.success) throw new PaymentError('validation');
    if (!isEnabled('giftSubscriptions')) throw new PaymentError('disabled', 404);
    return paymentTransaction(payload, user, async (req, db) => {
      await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${parsed.data.code},1))`);
      const gift = (
        await payload.find({
          collection: 'giftSubscriptions',
          req,
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { code: { equals: parsed.data.code } },
        })
      ).docs[0];
      if (!gift || gift.revoked || !gift.payment) throw new PaymentError('missing', 404);
      if (gift.redeemedBy) {
        if (relationId(gift.redeemedBy) === user.id) return { ok: true as const };
        throw new PaymentError('conflict', 409);
      }
      const payment = await payload.findByID({
        collection: 'payments',
        id: relationId(gift.payment),
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (payment.status !== 'succeeded') throw new PaymentError('conflict', 409);
      const current = await payload.count({
        collection: 'subscriptions',
        req,
        overrideAccess: false,
        where: {
          user: { equals: user.id },
          status: { in: ['active', 'pastDue', 'canceled'] },
          currentPeriodEnd: { greater_than: new Date().toISOString() },
        },
      });
      if (current.totalDocs) throw new PaymentError('conflict', 409);
      const now = new Date().toISOString();
      let end = now;
      for (let i = 0; i < gift.months; i++) end = addBillingPeriod(end, 'month');
      const sub = await payload.create({
        collection: 'subscriptions',
        req,
        overrideAccess: true,
        data: {
          user: user.id,
          plan: relationId(gift.plan),
          status: 'pending',
          provider: 'fake',
          providerSubscriptionId: `gift:${gift.id}`,
          currency: payment.currency,
          amount: 0,
          interval: gift.months === 12 ? 'year' : 'month',
        },
      });
      await applySubscriptionTransition(req, sub, {
        type: 'paymentSucceeded',
        at: now,
        periodStart: now,
        periodEnd: end,
      });
      await payload.update({
        collection: 'subscriptions',
        id: sub.id,
        req,
        overrideAccess: true,
        data: { cancelAtPeriodEnd: true },
      });
      await payload.update({
        collection: 'giftSubscriptions',
        id: gift.id,
        req,
        overrideAccess: true,
        data: { redeemedBy: user.id, redeemedAt: now, subscription: sub.id },
      });
      return { ok: true as const };
    });
  }
  if (action === 'refund') {
    if (!hasRole(user, ['admin', 'artist'])) throw new PaymentError('missing', 404);
    const parsed = z.object({ paymentId: z.number().int().positive() }).strict().safeParse(input);
    if (!parsed.success) throw new PaymentError('validation');
    await refundPayment(payload, parsed.data.paymentId);
    return { ok: true as const };
  }
  const parsed = (action === 'change-plan' ? changePlanSchema : subscriptionInput).safeParse(input);
  if (!parsed.success || !['cancel', 'pause', 'change-plan'].includes(action))
    throw new PaymentError('validation');
  return paymentTransaction(payload, user, async (req) => {
    const sub = await payload.findByID({
      collection: 'subscriptions',
      id: parsed.data.subscriptionId,
      req,
      overrideAccess: false,
      depth: 0,
    });
    if (relationId(sub.user) !== user.id) throw new PaymentError('missing', 404);
    if (action === 'cancel') {
      await paymentManager
        .get(sub.provider)
        .cancelSubscription(sub.providerSubscriptionId ?? String(sub.id), `cancel:${sub.id}`);
      await applySubscriptionTransition(
        req,
        sub,
        { type: 'cancel', at: new Date().toISOString() },
        { nextPlan: null, nextInterval: null, pauseUntil: null },
      );
    } else if (action === 'pause') {
      if (
        sub.status !== 'active' ||
        sub.cancelAtPeriodEnd ||
        !sub.currentPeriodEnd ||
        sub.pauseUntil
      )
        throw new PaymentError('conflict', 409);
      await payload.update({
        collection: 'subscriptions',
        id: sub.id,
        req,
        overrideAccess: true,
        data: {
          pauseUntil: addBillingPeriod(sub.currentPeriodEnd, 'month'),
          renewalQueuedFor: null,
        },
      });
    } else {
      const data = changePlanSchema.parse(input);
      if (sub.status !== 'active' || sub.cancelAtPeriodEnd) throw new PaymentError('conflict', 409);
      const plan = await payload.findByID({
        collection: 'plans',
        id: data.planId,
        req,
        overrideAccess: false,
        depth: 0,
      });
      if (
        !plan.isActive ||
        !plan.prices.some((p) => p.currency === sub.currency && p.interval === data.interval)
      )
        throw new PaymentError('missing', 404);
      await payload.update({
        collection: 'subscriptions',
        id: sub.id,
        req,
        overrideAccess: true,
        data: { nextPlan: plan.id, nextInterval: data.interval },
      });
    }
    return { ok: true as const };
  });
}
