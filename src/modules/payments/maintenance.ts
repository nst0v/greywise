import 'server-only';

import { syncSubscriptionRole } from '@/modules/identity/subscriptions';

import { queuePaymentMessage } from './notifications';
import { applySubscriptionTransition, releasePromo } from './processing';
import { paymentTransaction, relationId } from './transaction';

import type { Payload, Where } from 'payload';

const dayMs = 86_400_000;

export async function maintainPayments(payload: Payload, now = new Date()) {
  let after = 0;
  for (;;) {
    const result = await payload.find({
      collection: 'subscriptions',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: { id: { greater_than: after }, status: { in: ['active', 'pastDue', 'canceled'] } },
    });
    for (const initial of result.docs) {
      after = initial.id;
      await paymentTransaction(payload, relationId(initial.user), async (req) => {
        let sub = await payload.findByID({
          collection: 'subscriptions',
          id: initial.id,
          req,
          overrideAccess: true,
          depth: 0,
        });
        const due = sub.pauseUntil ?? sub.currentPeriodEnd;
        if (!due) return;
        const until = Date.parse(due) - now.getTime();
        const endsWithoutRenewal =
          sub.status === 'canceled' ||
          sub.cancelAtPeriodEnd ||
          sub.providerSubscriptionId?.startsWith('gift:');
        if (
          !endsWithoutRenewal &&
          sub.status === 'active' &&
          until <= 3 * dayMs &&
          until > 0 &&
          sub.remindedFor !== due
        ) {
          await queuePaymentMessage(req, sub, 'reminder');
          sub = await payload.update({
            collection: 'subscriptions',
            id: sub.id,
            req,
            overrideAccess: true,
            depth: 0,
            data: { remindedFor: due },
          });
        }
        if (
          !endsWithoutRenewal &&
          ['active', 'pastDue'].includes(sub.status) &&
          until <= dayMs &&
          sub.renewalQueuedFor !== due
        ) {
          await payload.jobs.queue({
            task: 'payment-renewal',
            req,
            overrideAccess: true,
            input: { subscriptionId: sub.id, periodEnd: due },
            waitUntil: new Date(Math.max(now.getTime(), Date.parse(due))),
          });
          sub = await payload.update({
            collection: 'subscriptions',
            id: sub.id,
            req,
            overrideAccess: true,
            depth: 0,
            data: { renewalQueuedFor: due },
          });
        }
        if (!endsWithoutRenewal && sub.status === 'active' && until <= 0) {
          sub = await applySubscriptionTransition(
            req,
            sub,
            { type: 'paymentFailed', at: due },
            { dunningDay: 0 },
          );
          await queuePaymentMessage(req, sub, 'dunning0');
        }
        if (sub.status === 'pastDue' && sub.graceEndsAt) {
          const graceStart = Date.parse(sub.graceEndsAt) - 3 * dayMs;
          const day = Math.floor((now.getTime() - graceStart) / dayMs);
          if (day >= 1 && (sub.dunningDay ?? 0) < 1)
            await queuePaymentMessage(req, sub, 'dunning1');
          if (day >= 3 && (sub.dunningDay ?? 0) < 3)
            await queuePaymentMessage(req, sub, 'dunning3');
          const dunningDay = day >= 3 ? 3 : day >= 1 ? 1 : sub.dunningDay;
          if (dunningDay !== sub.dunningDay)
            sub = await payload.update({
              collection: 'subscriptions',
              id: sub.id,
              req,
              overrideAccess: true,
              depth: 0,
              data: { dunningDay },
            });
        }
        if (
          (sub.status === 'pastDue' && Date.parse(sub.graceEndsAt ?? '') <= now.getTime()) ||
          (endsWithoutRenewal && Date.parse(sub.currentPeriodEnd ?? '') <= now.getTime())
        ) {
          sub = await applySubscriptionTransition(req, sub, {
            type: 'expire',
            at: now.toISOString(),
          });
        }
        await syncSubscriptionRole(req, relationId(sub.user));
      });
    }
    if (!result.hasNextPage) break;
  }
  after = 0;
  for (;;) {
    const stale: Where = {
      id: { greater_than: after },
      status: { equals: 'pending' },
      expiresAt: { less_than_equal: now.toISOString() },
    };
    const result = await payload.find({
      collection: 'payments',
      overrideAccess: true,
      depth: 0,
      limit: 100,
      sort: 'id',
      where: stale,
    });
    for (const initial of result.docs) {
      after = initial.id;
      await paymentTransaction(payload, relationId(initial.user), async (req) => {
        const payment = await payload.findByID({
          collection: 'payments',
          id: initial.id,
          req,
          overrideAccess: true,
          depth: 0,
        });
        if (payment.status !== 'pending') return;
        // Keep ambiguous real payments pending for reconciliation rather than releasing their promo.
        if (payment.provider !== 'fake') return;
        await payload.update({
          collection: 'payments',
          id: payment.id,
          req,
          overrideAccess: true,
          data: { status: 'canceled' },
        });
        await releasePromo(req, payment);
        if (payment.subscription) {
          const sub = await payload.findByID({
            collection: 'subscriptions',
            id: relationId(payment.subscription),
            req,
            overrideAccess: true,
            depth: 0,
          });
          if (sub.status === 'pending')
            await applySubscriptionTransition(req, sub, { type: 'expire', at: now.toISOString() });
        }
      });
    }
    if (!result.hasNextPage) break;
  }
}
