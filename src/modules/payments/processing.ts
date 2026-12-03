import 'server-only';

import { sql } from '@payloadcms/db-postgres';

import { changeCounter } from '@/lib/db/counters';
import { emitDomainEvent } from '@/lib/events';
import { entitledSubscriptions } from '@/modules/entitlements/policy';

import { queuePaymentMessage } from './notifications';
import { paymentMetadataSchema } from './schema';
import { addBillingPeriod, transitionSubscription } from './state';
import { paymentTransaction, relationId } from './transaction';
import { normalizedPaymentEventSchema } from './types';

import type { SubscriptionTransition } from './state';
import type { Subscription } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

export async function applySubscriptionTransition(
  req: PayloadRequest,
  subscription: Subscription,
  input: SubscriptionTransition,
  extra: Partial<
    Pick<
      Subscription,
      | 'provider'
      | 'plan'
      | 'amount'
      | 'interval'
      | 'nextPlan'
      | 'nextInterval'
      | 'paymentMethodId'
      | 'pauseUntil'
      | 'dunningDay'
    >
  > = {},
) {
  const result = transitionSubscription(subscription, input);
  if (!result.ok) throw new Error(result.error);
  if (!result.changed) return subscription;
  const updated = await req.payload.update({
    collection: 'subscriptions',
    id: subscription.id,
    req,
    overrideAccess: true,
    depth: 0,
    data: { ...result.state, ...extra },
  });
  if (result.event)
    await emitDomainEvent({
      type: result.event,
      collection: 'subscriptions',
      id: subscription.id,
      operation: 'update',
      doc: { ...updated },
      previousDoc: { ...subscription },
      req,
    });
  return updated;
}

export async function releasePromo(
  req: PayloadRequest,
  payment: { id: number; payload?: unknown },
) {
  const parsed = paymentMetadataSchema.safeParse(payment.payload);
  if (!parsed.success || !parsed.data.promoId || parsed.data.promoReleased) return;
  await changeCounter(req, 'promoCodes', parsed.data.promoId, 'usedCount', -1);
  await req.payload.update({
    collection: 'payments',
    id: payment.id,
    req,
    overrideAccess: true,
    depth: 0,
    data: { payload: { ...parsed.data, promoReleased: true } },
  });
}

async function queueRefund(req: PayloadRequest, paymentId: number) {
  await req.payload.jobs.queue({
    task: 'payment-refund',
    input: { paymentId },
    req,
    overrideAccess: true,
  });
}

export async function processPaymentEvent(payload: Payload, eventId: number) {
  const initial = await payload.findByID({
    collection: 'webhookEvents',
    id: eventId,
    overrideAccess: true,
    depth: 0,
  });
  if (initial.status === 'processed') return;
  try {
    const event = normalizedPaymentEventSchema.parse(initial.normalizedEvent);
    const initialPayment = await payload.findByID({
      collection: 'payments',
      id: event.paymentId,
      overrideAccess: true,
      depth: 0,
    });
    await paymentTransaction(payload, relationId(initialPayment.user), async (req, db) => {
      await db.execute(sql`SELECT id FROM webhook_events WHERE id=${eventId} FOR UPDATE`);
      const record = await payload.findByID({
        collection: 'webhookEvents',
        id: eventId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (record.status === 'processed') return;
      const payment = await payload.findByID({
        collection: 'payments',
        id: event.paymentId,
        req,
        overrideAccess: true,
        depth: 0,
      });
      if (
        payment.provider !== event.provider ||
        (payment.providerPaymentId && payment.providerPaymentId !== event.providerPaymentId) ||
        payment.amount !== event.amount ||
        payment.currency !== event.currency
      )
        throw new Error('Verified event does not match the stored payment');
      if (!payment.providerPaymentId)
        await payload.update({
          collection: 'payments',
          id: payment.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: { providerPaymentId: event.providerPaymentId },
        });
      const meta = paymentMetadataSchema.parse(payment.payload);
      await payload.update({
        collection: 'webhookEvents',
        id: eventId,
        req,
        overrideAccess: true,
        data: { status: 'processing', attempts: (record.attempts ?? 0) + 1, lastError: null },
      });
      const ignore =
        payment.status === 'refunded' ||
        (payment.status === 'succeeded' && event.status !== 'refunded') ||
        ((payment.status === 'failed' || payment.status === 'canceled') &&
          event.status === 'pending');
      if (!ignore && event.status !== 'pending') {
        const now = new Date().toISOString();
        let refundOnly = false;
        if (event.status === 'succeeded') {
          if (meta.promoId && meta.promoReleased) {
            await db.execute(sql`SELECT id FROM promo_codes WHERE id=${meta.promoId} FOR UPDATE`);
            const promo = await payload.findByID({
              collection: 'promoCodes',
              id: meta.promoId,
              req,
              overrideAccess: true,
              depth: 0,
            });
            if (promo.maxUses && (promo.usedCount ?? 0) >= promo.maxUses) refundOnly = true;
            else {
              await changeCounter(req, 'promoCodes', meta.promoId, 'usedCount', 1);
              meta.promoReleased = false;
            }
          }
          if (meta.kind === 'subscription' && !meta.gift && !meta.upgradeFrom) {
            meta.periodStart ??= now;
            meta.periodEnd ??= addBillingPeriod(meta.periodStart, meta.interval);
          }
        }
        if (meta.kind === 'subscription' && !meta.gift && payment.subscription) {
          const subscription = await payload.findByID({
            collection: 'subscriptions',
            id: relationId(payment.subscription),
            req,
            overrideAccess: true,
            depth: 0,
          });
          if (event.status === 'succeeded' && !refundOnly) {
            if (meta.upgradeFrom) {
              const targetPlan = await payload.findByID({
                collection: 'plans',
                id: meta.productId,
                req,
                overrideAccess: true,
                depth: 0,
              });
              const currentPlan = await payload.findByID({
                collection: 'plans',
                id: relationId(subscription.plan),
                req,
                overrideAccess: true,
                depth: 0,
              });
              refundOnly =
                !targetPlan.isActive ||
                targetPlan.level <= currentPlan.level ||
                !meta.periodEnd ||
                !transitionSubscription(subscription, {
                  type: 'upgradePaid',
                  at: now,
                  periodEnd: meta.periodEnd,
                }).ok;
              if (!refundOnly && meta.periodEnd)
                await applySubscriptionTransition(
                  req,
                  subscription,
                  { type: 'upgradePaid', at: now, periodEnd: meta.periodEnd },
                  {
                    plan: meta.productId,
                    amount: meta.baseAmount,
                    ...(payment.amount > 0 ? { provider: payment.provider } : {}),
                    ...(event.paymentMethodId ? { paymentMethodId: event.paymentMethodId } : {}),
                    nextPlan: null,
                    nextInterval: null,
                  },
                );
            } else {
              const overlaps = await payload.count({
                collection: 'subscriptions',
                req,
                overrideAccess: true,
                where: {
                  and: [
                    entitledSubscriptions(relationId(payment.user), new Date(now)),
                    { id: { not_equals: subscription.id } },
                  ],
                },
              });
              const plan = await payload.findByID({
                collection: 'plans',
                id: meta.productId,
                req,
                overrideAccess: true,
                depth: 0,
              });
              const paidPeriod = {
                type: 'paymentSucceeded' as const,
                at: now,
                periodStart: meta.periodStart ?? now,
                periodEnd: meta.periodEnd ?? addBillingPeriod(now, meta.interval),
              };
              const transition = transitionSubscription(subscription, paidPeriod);
              refundOnly =
                !plan.isActive || overlaps.totalDocs > 0 || !transition.ok || !transition.changed;
              if (!refundOnly)
                await applySubscriptionTransition(req, subscription, paidPeriod, {
                  plan: meta.productId,
                  amount: meta.baseAmount,
                  interval: meta.interval,
                  ...(payment.amount > 0 ? { provider: payment.provider } : {}),
                  nextPlan: null,
                  nextInterval: null,
                  pauseUntil: null,
                  dunningDay: null,
                  ...(event.paymentMethodId ? { paymentMethodId: event.paymentMethodId } : {}),
                });
            }
          } else if (
            event.status === 'failed' &&
            !meta.upgradeFrom &&
            (subscription.status === 'pending' ||
              (subscription.status === 'active' &&
                (!(meta.billingDue ?? meta.periodStart) ||
                  (meta.billingDue ?? meta.periodStart) ===
                    (subscription.pauseUntil ?? subscription.currentPeriodEnd))))
          ) {
            const updated = await applySubscriptionTransition(
              req,
              subscription,
              { type: 'paymentFailed', at: meta.periodStart ?? now },
              subscription.status === 'active' ? { dunningDay: 0 } : {},
            );
            if (updated.status === 'pastDue') await queuePaymentMessage(req, updated, 'dunning0');
          } else if (
            event.status === 'refunded' &&
            meta.entitlementApplied !== false &&
            (meta.periodEnd === subscription.currentPeriodEnd ||
              (!meta.periodEnd && subscription.status === 'pending'))
          ) {
            await applySubscriptionTransition(req, subscription, { type: 'refund', at: now });
          }
        }
        if (event.status === 'succeeded') meta.entitlementApplied = !refundOnly;
        await payload.update({
          collection: 'payments',
          id: payment.id,
          req,
          overrideAccess: true,
          depth: 0,
          data: {
            status: event.status,
            payload: meta,
            ...(event.status === 'succeeded' ? { paidAt: now } : {}),
          },
        });
        if (event.status === 'failed' || event.status === 'refunded')
          await releasePromo(req, { id: payment.id, payload: meta });
        if (refundOnly) await queueRefund(req, payment.id);
        if (meta.kind === 'course' && payment.course && !refundOnly) {
          const courseId = relationId(payment.course);
          const enrollment = (
            await payload.find({
              collection: 'courseEnrollments',
              req,
              overrideAccess: true,
              depth: 0,
              limit: 1,
              where: { user: { equals: relationId(payment.user) }, course: { equals: courseId } },
            })
          ).docs[0];
          if (
            event.status === 'succeeded' &&
            (!enrollment ||
              (enrollment.expiresAt && Date.parse(enrollment.expiresAt) <= Date.now()))
          ) {
            const data = {
              user: relationId(payment.user),
              course: courseId,
              source: 'native' as const,
              payment: payment.id,
              grantedAt: now,
              expiresAt: null,
            };
            if (enrollment)
              await payload.update({
                collection: 'courseEnrollments',
                id: enrollment.id,
                req,
                overrideAccess: true,
                data,
              });
            else
              await payload.create({
                collection: 'courseEnrollments',
                req,
                overrideAccess: true,
                data,
              });
          }
          if (
            event.status === 'refunded' &&
            enrollment?.payment &&
            relationId(enrollment.payment) === payment.id
          )
            await payload.update({
              collection: 'courseEnrollments',
              id: enrollment.id,
              req,
              overrideAccess: true,
              data: { expiresAt: now },
            });
          Reflect.deleteProperty(req.context, `courseEnrollment:${courseId}`);
        }
        if (meta.kind === 'order' && payment.order && !refundOnly)
          await payload.update({
            collection: 'orders',
            id: relationId(payment.order),
            req,
            overrideAccess: true,
            depth: 0,
            data: {
              status:
                event.status === 'succeeded'
                  ? 'paid'
                  : event.status === 'refunded'
                    ? 'refunded'
                    : 'pending',
            },
          });
        if (meta.gift && !refundOnly) {
          let gift = (
            await payload.find({
              collection: 'giftSubscriptions',
              req,
              overrideAccess: true,
              depth: 0,
              limit: 1,
              where: { payment: { equals: payment.id } },
            })
          ).docs[0];
          if (gift && event.status === 'refunded') {
            await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${gift.code},1))`);
            gift = await payload.findByID({
              collection: 'giftSubscriptions',
              id: gift.id,
              req,
              overrideAccess: true,
              depth: 0,
            });
          }
          if (event.status === 'succeeded' && !gift) {
            const { randomBytes } = await import('node:crypto');
            await payload.create({
              collection: 'giftSubscriptions',
              req,
              overrideAccess: true,
              data: {
                code: randomBytes(18).toString('base64url'),
                plan: meta.productId,
                months: meta.interval === 'year' ? 12 : 1,
                buyer: relationId(payment.user),
                payment: payment.id,
              },
            });
          }
          if (event.status === 'refunded' && gift) {
            await payload.update({
              collection: 'giftSubscriptions',
              id: gift.id,
              req,
              overrideAccess: true,
              data: { revoked: true },
            });
            if (gift.subscription) {
              const granted = await payload.findByID({
                collection: 'subscriptions',
                id: relationId(gift.subscription),
                req,
                overrideAccess: true,
                depth: 0,
              });
              await applySubscriptionTransition(req, granted, { type: 'refund', at: now });
            }
          }
        }
      }
      await payload.update({
        collection: 'webhookEvents',
        id: eventId,
        req,
        overrideAccess: true,
        data: { status: 'processed', processedAt: new Date().toISOString(), lastError: null },
      });
    });
  } catch (error) {
    await payload.db.drizzle.execute(
      sql`UPDATE webhook_events SET status='failed', attempts=coalesce(attempts,0)+1, last_error=${error instanceof Error ? error.message.slice(0, 1000) : 'processing_failed'}, updated_at=now() WHERE id=${eventId} AND status<>'processed'`,
    );
    throw error;
  }
}
