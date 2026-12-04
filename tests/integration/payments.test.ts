import { createHash, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { features } from '@/config/features';
import { env } from '@/lib/env';
import { getPayloadClient } from '@/lib/payload';
import { getLevel, hasCourse } from '@/modules/entitlements';
import { startCheckout } from '@/modules/payments/checkout';
import { handlePaymentPost } from '@/modules/payments/http';
import { maintainPayments } from '@/modules/payments/maintenance';
import { processPaymentEvent } from '@/modules/payments/processing';
import { renewSubscription } from '@/modules/payments/renewals';
import { paymentMetadataSchema } from '@/modules/payments/schema';
import { runPaymentAction, runWebhookJob, simulatePayment } from '@/modules/payments/service';
import { relationId } from '@/modules/payments/transaction';
import { handlePaymentWebhook, storeVerifiedEvent } from '@/modules/payments/webhooks';
import { userFactory } from '@/testing/factories/identity';

import { issueFixtureSession as issueSession } from '../helpers/auth-session';

import type { CheckoutInput } from '@/modules/payments/schema';
import type { Payment, Plan, Subscription, User } from '@/payload-types';
import type { Payload } from 'payload';

type Actor = { user: User; headers: Headers };
let payload: Payload;
const run = Date.now();
const actors: Actor[] = [];
const plans: Plan[] = [];
const promoIds: number[] = [];
let course = 0;
const day = 86_400_000;
const sqlList = (values: string[]) =>
  values.length
    ? sql.join(
        values.map((value) => sql`${value}`),
        sql`, `,
      )
    : sql`NULL`;

async function actor(locale: 'ru' | 'uk' = 'ru', role: 'fan' | 'artist' = 'fan'): Promise<Actor> {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: { ...userFactory(locale, (run + actors.length) % 1_000_000_000, role), currency: 'EUR' },
  });
  const session = await issueSession(payload, user, false, new Headers());
  const result = {
    user,
    headers: new Headers({
      cookie: session.cookie.split(';')[0] ?? '',
      origin: env.NEXT_PUBLIC_SITE_URL,
    }),
  };
  actors.push(result);
  return result;
}
function plan(index: number) {
  const found = plans[index];
  if (!found) throw new Error('Missing payment plan fixture');
  return found;
}
function input(productId: number, extra: Partial<CheckoutInput> = {}) {
  return {
    kind: 'subscription' as const,
    productId,
    currency: 'EUR' as const,
    interval: 'month' as const,
    locale: 'ru' as const,
    idempotencyKey: randomUUID(),
    ...extra,
  };
}
async function payment(id: number): Promise<Payment> {
  return payload.findByID({ collection: 'payments', id, overrideAccess: true, depth: 0 });
}
async function subscriptionFor(userId: number): Promise<Subscription> {
  const found = (
    await payload.find({
      collection: 'subscriptions',
      overrideAccess: true,
      depth: 0,
      limit: 1,
      sort: '-id',
      where: { user: { equals: userId } },
    })
  ).docs[0];
  if (!found) throw new Error('Missing payment subscription fixture');
  return found;
}
async function level(who: Actor): Promise<number> {
  const user = await payload.findByID({
    collection: 'users',
    id: who.user.id,
    overrideAccess: true,
    depth: 0,
  });
  const req = await createLocalReq({ user }, payload);
  const result = await getLevel(req);
  expect(user.roles.includes('vip')).toBe(result > 0);
  return result;
}
async function enrolled(who: Actor) {
  const req = await createLocalReq({ user: who.user }, payload);
  return hasCourse(req, course);
}
async function buy(who: Actor, index: number, extra: Partial<CheckoutInput> = {}) {
  const checkout = await startCheckout(payload, who.user, input(plan(index).id, extra));
  await simulatePayment(payload, who.user, { paymentId: checkout.paymentId, status: 'succeeded' });
  expect((await payment(checkout.paymentId)).status).toBe('succeeded');
  return checkout;
}

beforeAll(async () => {
  payload = await getPayloadClient();
  for (const [index, [name, amount]] of (
    [
      ['Fan', 199],
      ['Star', 499],
      ['Legend', 999],
    ] as const
  ).entries()) {
    plans.push(
      await payload.create({
        collection: 'plans',
        overrideAccess: true,
        locale: 'ru',
        data: {
          code: `payment-test-${run}-${index}`,
          name,
          level: index + 1,
          isActive: true,
          perks: [{ text: 'Материалы для участников' }],
          prices: (
            [
              ['EUR', amount],
              ['RUB', amount * 100],
              ['UAH', index === 0 ? 9900 : index === 1 ? 24900 : 49900],
            ] as const
          ).flatMap(([currency, value]) => [
            { currency, interval: 'month' as const, amount: value },
            { currency, interval: 'year' as const, amount: value * 10 },
          ]),
        },
      }),
    );
  }
  const created = await payload.create({
    collection: 'courses',
    overrideAccess: true,
    locale: 'ru',
    data: {
      title: 'Курс для проверки оплаты',
      slug: `payment-course-${run}`,
      _status: 'published',
      singleLanguage: true,
      publishedAt: new Date(Date.now() - day).toISOString(),
      status: 'available',
      nativeCheckoutEnabled: true,
      tariffs: [
        {
          name: 'Записи курса',
          style: 'paper',
          status: 'available',
          prices: [
            { currency: 'EUR', amount: 2500 },
            { currency: 'RUB', amount: 250000 },
            { currency: 'UAH', amount: 125000 },
          ],
        },
      ],
    },
  });
  course = created.id;
}, 30_000);

afterAll(async () => {
  if (!payload) return;
  try {
    const userIds = actors.map((who) => who.user.id);
    if (userIds.length) {
      const payments = (
        await payload.find({
          collection: 'payments',
          overrideAccess: true,
          depth: 0,
          limit: 1000,
          where: { user: { in: userIds } },
        })
      ).docs;
      const subscriptions = (
        await payload.find({
          collection: 'subscriptions',
          overrideAccess: true,
          depth: 0,
          limit: 1000,
          where: { user: { in: userIds } },
        })
      ).docs;
      const notifications = (
        await payload.find({
          collection: 'notifications',
          overrideAccess: true,
          depth: 0,
          limit: 1000,
          where: { user: { in: userIds } },
        })
      ).docs;
      const paymentIds = payments.map((record) => String(record.id));
      const eventRows = await payload.db.drizzle.execute(
        sql`SELECT id FROM webhook_events WHERE normalized_event->>'paymentId' IN (${sqlList(paymentIds)})`,
      );
      const eventIds = eventRows.rows.map((row) => String(row.id));
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE task_slug IN ('payment-webhook','payment-renewal','payment-message','notification-deliver') AND (input->>'eventId' IN (${sqlList(eventIds)}) OR input->>'subscriptionId' IN (${sqlList(subscriptions.map((record) => String(record.id)))}) OR input->>'notificationId' IN (${sqlList(notifications.map((record) => String(record.id)))}))`,
      );
      for (const row of eventRows.rows)
        await payload.delete({
          collection: 'webhookEvents',
          id: Number(row.id),
          overrideAccess: true,
        });
      await payload.delete({
        collection: 'giftSubscriptions',
        overrideAccess: true,
        where: { buyer: { in: userIds } },
      });
      for (const collection of [
        'courseEnrollments',
        'notifications',
        'payments',
        'orders',
        'subscriptions',
      ] as const) {
        const records = (
          await payload.find({
            collection,
            overrideAccess: true,
            depth: 0,
            limit: 1000,
            where: { user: { in: userIds } },
          })
        ).docs;
        for (const record of records)
          await payload.delete({ collection, id: record.id, overrideAccess: true, depth: 0 });
      }
    }
    for (const id of promoIds)
      await payload.delete({ collection: 'promoCodes', id, overrideAccess: true });
    if (course) await payload.delete({ collection: 'courses', id: course, overrideAccess: true });
    for (const record of plans)
      await payload.delete({ collection: 'plans', id: record.id, overrideAccess: true });
    for (const who of actors)
      await payload.delete({ collection: 'users', id: who.user.id, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
}, 60_000);

describe('payments engine on PostgreSQL with signed FakeProvider webhooks', () => {
  it('creates one payment and pending subscription for concurrent clicks with same or different browser UUIDs', async () => {
    const who = await actor();
    const intent = input(plan(0).id);
    const results = await Promise.all([
      startCheckout(payload, who.user, intent),
      startCheckout(payload, who.user, intent),
      startCheckout(payload, who.user, { ...intent, idempotencyKey: randomUUID() }),
    ]);
    expect(new Set(results.map((result) => result.paymentId)).size).toBe(1);
    expect(
      (
        await payload.count({
          collection: 'payments',
          overrideAccess: true,
          where: { user: { equals: who.user.id } },
        })
      ).totalDocs,
    ).toBe(1);
    expect(
      (
        await payload.count({
          collection: 'subscriptions',
          overrideAccess: true,
          where: { user: { equals: who.user.id } },
        })
      ).totalDocs,
    ).toBe(1);
    const checkout = results[0];
    if (!checkout) throw new Error('Missing checkout');
    expect(checkout.url).toContain(`/ru/checkout/fake/${checkout.paymentId}`);
    await expect(
      startCheckout(payload, who.user, { ...intent, productId: plan(1).id }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  it.each([0, 1, 2])(
    'buys tier %i and derives the correct access level in EUR, RUB and UAH',
    async (index) => {
      const who = await actor(index === 1 ? 'uk' : 'ru');
      const currency = (['EUR', 'RUB', 'UAH'] as const)[index];
      if (!currency) throw new Error('Missing fixture currency');
      const checkout = await buy(who, index, {
        currency,
        locale: who.user.locale,
        interval: index === 2 ? 'year' : 'month',
      });
      expect(await level(who)).toBe(index + 1);
      const paid = await payment(checkout.paymentId);
      const price = plan(index).prices.find(
        (row) => row.currency === currency && row.interval === (index === 2 ? 'year' : 'month'),
      );
      expect(paid.amount).toBe(price?.amount);
      expect(paid.currency).toBe(currency);
    },
  );

  it('stores a duplicate webhook once and grants a course exactly once across repeated success events', async () => {
    const who = await actor('uk');
    const checkout = await startCheckout(
      payload,
      who.user,
      input(course, { kind: 'course', locale: 'uk' }),
    );
    const eventId = `payment-test-${run}-course-${checkout.paymentId}`;
    await Promise.all(
      [0, 1].map(() =>
        simulatePayment(payload, who.user, {
          paymentId: checkout.paymentId,
          status: 'succeeded',
          eventId,
        }),
      ),
    );
    expect((await payment(checkout.paymentId)).status).toBe('succeeded');
    await simulatePayment(payload, who.user, {
      paymentId: checkout.paymentId,
      status: 'succeeded',
      eventId: `${eventId}-redelivery`,
    });
    const events = await payload.find({
      collection: 'webhookEvents',
      overrideAccess: true,
      depth: 0,
      limit: 5,
      where: { eventId: { equals: `simulate_${checkout.paymentId}_succeeded_${eventId}` } },
    });
    expect(events.docs).toHaveLength(1);
    expect(events.docs[0]).toMatchObject({ status: 'processed', attempts: 1 });
    expect(
      (
        await payload.count({
          collection: 'courseEnrollments',
          overrideAccess: true,
          where: { user: { equals: who.user.id }, course: { equals: course } },
        })
      ).totalDocs,
    ).toBe(1);
    expect(await enrolled(who)).toBe(true);
    expect(await level(who)).toBe(0);
    await simulatePayment(payload, who.user, { paymentId: checkout.paymentId, status: 'refunded' });
    expect(await enrolled(who)).toBe(false);
  });

  it('charges only the remaining upgrade value and keeps the original paid period', async () => {
    const who = await actor();
    await buy(who, 0);
    const before = await subscriptionFor(who.user.id);
    const checkout = await startCheckout(payload, who.user, input(plan(1).id, { upgrade: true }));
    const charged = await payment(checkout.paymentId);
    expect(charged.amount).toBeGreaterThan(0);
    expect(charged.amount).toBeLessThanOrEqual(300);
    await simulatePayment(payload, who.user, {
      paymentId: checkout.paymentId,
      status: 'succeeded',
    });
    expect(await level(who)).toBe(2);
    const after = await subscriptionFor(who.user.id);
    expect(after.id).toBe(before.id);
    expect(relationId(after.plan)).toBe(plan(1).id);
    expect(after.amount).toBe(499);
    expect(after.currentPeriodEnd).toBe(before.currentPeriodEnd);
  });

  it('keeps canceled access until period end and revokes refunded access immediately', async () => {
    const who = await actor();
    const checkout = await buy(who, 2);
    const sub = await subscriptionFor(who.user.id);
    await runPaymentAction('cancel', { subscriptionId: sub.id }, who.headers);
    expect((await subscriptionFor(who.user.id)).status).toBe('canceled');
    expect(await level(who)).toBe(3);
    await runPaymentAction('cancel', { subscriptionId: sub.id }, who.headers);
    expect(await level(who)).toBe(3);
    await simulatePayment(payload, who.user, { paymentId: checkout.paymentId, status: 'refunded' });
    expect((await subscriptionFor(who.user.id)).status).toBe('expired');
    expect(await level(who)).toBe(0);
  });

  it('renews successfully without interrupting access and applies a scheduled cheaper plan at renewal', async () => {
    const who = await actor();
    await buy(who, 1);
    const sub = await subscriptionFor(who.user.id);
    await runPaymentAction(
      'change-plan',
      { subscriptionId: sub.id, planId: plan(0).id, interval: 'month' },
      who.headers,
    );
    expect(await level(who)).toBe(2);
    const result = await runPaymentAction(
      'simulate-renewal',
      { subscriptionId: sub.id, status: 'succeeded' },
      who.headers,
    );
    expect(result).toMatchObject({ ok: true });
    const after = await subscriptionFor(who.user.id);
    expect(after.status).toBe('active');
    expect(relationId(after.plan)).toBe(plan(0).id);
    expect(after.amount).toBe(199);
    expect(Date.parse(after.currentPeriodEnd ?? '')).toBeGreaterThan(
      Date.parse(sub.currentPeriodEnd ?? ''),
    );
    expect(await level(who)).toBe(1);
  });

  it('keeps three-day grace after renewal failure, queues day 0/1/3 once, then expires', async () => {
    const who = await actor();
    await buy(who, 0);
    const sub = await subscriptionFor(who.user.id);
    const due = new Date(Date.now() - 2 * day).toISOString();
    await payload.update({
      collection: 'subscriptions',
      id: sub.id,
      overrideAccess: true,
      data: {
        currentPeriodStart: new Date(Date.now() - 32 * day).toISOString(),
        currentPeriodEnd: due,
        paymentMethodId: null,
      },
    });
    const renewalId = await renewSubscription(payload, sub.id, due);
    const event = (
      await payload.find({
        collection: 'webhookEvents',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { eventId: { equals: `renewal_${renewalId}_failed` } },
      })
    ).docs[0];
    if (!event) throw new Error('Missing failed renewal event');
    await runWebhookJob(payload, event.id);
    const failed = await subscriptionFor(who.user.id);
    expect(failed.status).toBe('pastDue');
    expect(Date.parse(failed.graceEndsAt ?? '') - Date.parse(due)).toBe(3 * day);
    expect(await level(who)).toBe(1);
    await maintainPayments(payload);
    await payload.update({
      collection: 'subscriptions',
      id: sub.id,
      overrideAccess: true,
      data: { graceEndsAt: new Date(Date.now() - 1_000).toISOString() },
    });
    await maintainPayments(payload);
    await maintainPayments(payload);
    expect((await subscriptionFor(who.user.id)).status).toBe('expired');
    expect(await level(who)).toBe(0);
    const notices = await payload.find({
      collection: 'notifications',
      overrideAccess: true,
      depth: 0,
      limit: 20,
      where: { user: { equals: who.user.id }, type: { equals: 'dunning' } },
    });
    expect(
      notices.docs
        .map((notice) =>
          typeof notice.payload === 'object' && notice.payload && 'kind' in notice.payload
            ? notice.payload.kind
            : '',
        )
        .sort(),
    ).toEqual(['dunning0', 'dunning1', 'dunning3']);
  });

  it('refunds only the paid period owned by that payment after a renewal', async () => {
    const who = await actor();
    const initial = await buy(who, 0);
    const original = await subscriptionFor(who.user.id);
    expect(paymentMetadataSchema.parse((await payment(initial.paymentId)).payload).periodEnd).toBe(
      original.currentPeriodEnd,
    );
    const renewal = await runPaymentAction(
      'simulate-renewal',
      { subscriptionId: original.id, status: 'succeeded' },
      who.headers,
    );
    if (!('paymentId' in renewal) || !renewal.paymentId) throw new Error('Missing renewal payment');
    expect(await level(who)).toBe(1);
    await simulatePayment(payload, who.user, { paymentId: initial.paymentId, status: 'refunded' });
    expect(await level(who)).toBe(1);
    await simulatePayment(payload, who.user, { paymentId: renewal.paymentId, status: 'refunded' });
    expect(await level(who)).toBe(0);
  });

  it('expires a failed initial checkout and permits a fresh purchase', async () => {
    const who = await actor();
    const checkout = await startCheckout(payload, who.user, input(plan(0).id));
    await simulatePayment(payload, who.user, { paymentId: checkout.paymentId, status: 'failed' });
    expect((await subscriptionFor(who.user.id)).status).toBe('expired');
    expect(await level(who)).toBe(0);
    const retry = await startCheckout(payload, who.user, input(plan(0).id));
    expect(retry.paymentId).not.toBe(checkout.paymentId);
    await simulatePayment(payload, who.user, { paymentId: retry.paymentId, status: 'succeeded' });
    expect(await level(who)).toBe(1);
  });

  it('ignores a failed renewal event that arrives after its successful recovery', async () => {
    const who = await actor();
    await buy(who, 0);
    const sub = await subscriptionFor(who.user.id);
    const renewal = await runPaymentAction(
      'simulate-renewal',
      { subscriptionId: sub.id, status: 'failed' },
      who.headers,
    );
    if (!('paymentId' in renewal) || !renewal.paymentId)
      throw new Error('Missing failed renewal payment');
    expect((await subscriptionFor(who.user.id)).status).toBe('pastDue');
    await simulatePayment(payload, who.user, { paymentId: renewal.paymentId, status: 'succeeded' });
    expect((await subscriptionFor(who.user.id)).status).toBe('active');
    expect(await level(who)).toBe(1);
    await simulatePayment(payload, who.user, {
      paymentId: renewal.paymentId,
      status: 'failed',
      eventId: `payment-test-${run}-stale-failure-${renewal.paymentId}`,
    });
    expect((await subscriptionFor(who.user.id)).status).toBe('active');
    expect(await level(who)).toBe(1);
  });

  it('keeps cancellation when an already-started renewal charge succeeds later', async () => {
    const who = await actor();
    await buy(who, 0);
    const sub = await subscriptionFor(who.user.id);
    if (!sub.currentPeriodEnd) throw new Error('Missing paid period');
    const renewalId = await renewSubscription(payload, sub.id, sub.currentPeriodEnd, 'succeeded');
    await runPaymentAction('cancel', { subscriptionId: sub.id }, who.headers);
    const event = (
      await payload.find({
        collection: 'webhookEvents',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { eventId: { equals: `renewal_${renewalId}_succeeded` } },
      })
    ).docs[0];
    if (!event) throw new Error('Missing in-flight renewal event');
    await runWebhookJob(payload, event.id);
    const canceled = await subscriptionFor(who.user.id);
    expect(canceled.status).toBe('canceled');
    expect(canceled.cancelAtPeriodEnd).toBe(true);
    expect(Date.parse(canceled.currentPeriodEnd ?? '')).toBeGreaterThan(
      Date.parse(sub.currentPeriodEnd),
    );
    expect(await level(who)).toBe(1);
  });

  it('cleans abandoned pending payments and releases their pending subscription', async () => {
    const who = await actor();
    const checkout = await startCheckout(payload, who.user, input(plan(0).id));
    await payload.update({
      collection: 'payments',
      id: checkout.paymentId,
      overrideAccess: true,
      data: { expiresAt: new Date(Date.now() - 1_000).toISOString() },
    });
    await maintainPayments(payload);
    expect((await payment(checkout.paymentId)).status).toBe('canceled');
    expect((await subscriptionFor(who.user.id)).status).toBe('expired');
    const retry = await startCheckout(payload, who.user, input(plan(0).id));
    expect(retry.paymentId).not.toBe(checkout.paymentId);
    expect(await level(who)).toBe(0);
  });

  it('reserves the final promo use atomically and releases it after a failed payment', async () => {
    const first = await actor();
    const second = await actor();
    const code = `PAYMENT-TEST-${run}`;
    const promo = await payload.create({
      collection: 'promoCodes',
      overrideAccess: true,
      data: {
        code,
        type: 'percent',
        value: 25,
        maxUses: 1,
        startsAt: new Date(Date.now() - day).toISOString(),
        endsAt: new Date(Date.now() + day).toISOString(),
      },
    });
    promoIds.push(promo.id);
    const results = await Promise.allSettled(
      [first, second].map((who) =>
        startCheckout(payload, who.user, input(course, { kind: 'course', promoCode: code })),
      ),
    );
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const won = results.findIndex((result) => result.status === 'fulfilled');
    const winner = won === 0 ? first : second;
    const loser = won === 0 ? second : first;
    const result = results[won];
    if (!result || result.status !== 'fulfilled') throw new Error('Missing winning promo payment');
    expect((await payment(result.value.paymentId)).amount).toBe(1875);
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(1);
    await simulatePayment(payload, winner.user, {
      paymentId: result.value.paymentId,
      status: 'failed',
    });
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(0);
    await startCheckout(payload, loser.user, input(course, { kind: 'course', promoCode: code }));
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(1);
  });

  it('validates fixed promo currency and validity windows before reserving a use', async () => {
    const who = await actor();
    const code = `PAYMENT-FIXED-${run}`;
    const promo = await payload.create({
      collection: 'promoCodes',
      overrideAccess: true,
      data: {
        code,
        type: 'amount',
        value: 100,
        currency: 'EUR',
        startsAt: new Date(Date.now() + day).toISOString(),
        endsAt: new Date(Date.now() + 2 * day).toISOString(),
      },
    });
    promoIds.push(promo.id);
    await expect(
      startCheckout(payload, who.user, input(course, { kind: 'course', promoCode: code })),
    ).rejects.toMatchObject({ code: 'promo' });
    await payload.update({
      collection: 'promoCodes',
      id: promo.id,
      overrideAccess: true,
      data: {
        startsAt: new Date(Date.now() - 2 * day).toISOString(),
        endsAt: new Date(Date.now() - day).toISOString(),
      },
    });
    await expect(
      startCheckout(payload, who.user, input(course, { kind: 'course', promoCode: code })),
    ).rejects.toMatchObject({ code: 'promo' });
    await payload.update({
      collection: 'promoCodes',
      id: promo.id,
      overrideAccess: true,
      data: { endsAt: new Date(Date.now() + day).toISOString() },
    });
    await expect(
      startCheckout(
        payload,
        who.user,
        input(course, { kind: 'course', currency: 'RUB', promoCode: code }),
      ),
    ).rejects.toMatchObject({ code: 'promo' });
    const checkout = await startCheckout(
      payload,
      who.user,
      input(course, { kind: 'course', promoCode: code }),
    );
    expect((await payment(checkout.paymentId)).amount).toBe(2400);
    expect(
      (await payload.findByID({ collection: 'promoCodes', id: promo.id, overrideAccess: true }))
        .usedCount,
    ).toBe(1);
  });

  it('queues one upcoming-renewal reminder and one due charge despite repeated scheduler sweeps', async () => {
    const who = await actor();
    await buy(who, 0);
    const sub = await subscriptionFor(who.user.id);
    const due = new Date(Date.now() + 12 * 3_600_000).toISOString();
    await payload.update({
      collection: 'subscriptions',
      id: sub.id,
      overrideAccess: true,
      data: { currentPeriodEnd: due },
    });
    await maintainPayments(payload);
    await maintainPayments(payload);
    const reminders = await payload.find({
      collection: 'notifications',
      overrideAccess: true,
      depth: 0,
      limit: 10,
      where: { user: { equals: who.user.id }, type: { equals: 'renewal' } },
    });
    expect(reminders.docs).toHaveLength(1);
    expect(reminders.docs[0]?.payload).toMatchObject({ kind: 'reminder', periodEnd: due });
    const charges = await payload.db.drizzle.execute(
      sql`SELECT count(*)::int AS count FROM payload_jobs WHERE task_slug='payment-renewal' AND input->>'subscriptionId'=${String(sub.id)} AND input->>'periodEnd'=${due}`,
    );
    expect(charges.rows[0]?.count).toBe(1);
    expect(await level(who)).toBe(1);
  });

  it('requires authentication, rejects forged ownership/cross-origin writes, and verifies webhook signatures', async () => {
    const owner = await actor();
    const other = await actor();
    const intent = input(plan(0).id);
    await expect(runPaymentAction('checkout', intent, new Headers())).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      startCheckout(payload, owner.user, { ...intent, user: other.user.id }),
    ).rejects.toMatchObject({ code: 'validation' });
    const checkout = await startCheckout(payload, owner.user, intent);
    await expect(
      simulatePayment(payload, other.user, { paymentId: checkout.paymentId, status: 'succeeded' }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      runPaymentAction('refund', { paymentId: checkout.paymentId }, owner.headers),
    ).rejects.toMatchObject({ status: 404 });
    const crossOrigin = await handlePaymentPost(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/payments/checkout`, {
        method: 'POST',
        headers: { origin: 'https://foreign.invalid', 'content-type': 'application/json' },
        body: JSON.stringify(intent),
      }),
      'checkout',
    );
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get('cache-control')).toContain('no-store');
    const forged = await handlePaymentWebhook(
      new Request(`${env.NEXT_PUBLIC_SITE_URL}/api/webhooks/payments/fake`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: randomUUID(), status: 'succeeded' }),
      }),
      'fake',
    );
    expect(forged.status).toBe(403);
    expect((await payment(checkout.paymentId)).status).toBe('pending');
  });

  it('records a verified mismatched event as failed without issuing any access', async () => {
    const who = await actor();
    const checkout = await startCheckout(payload, who.user, input(plan(0).id));
    const record = await payment(checkout.paymentId);
    if (!record.providerPaymentId) throw new Error('Missing Fake provider payment');
    const event = {
      eventId: `payment-test-${run}-wrong-${record.id}`,
      provider: 'fake' as const,
      paymentId: record.id,
      providerPaymentId: record.providerPaymentId,
      amount: record.amount + 1,
      currency: record.currency,
      status: 'succeeded' as const,
    };
    const stored = await storeVerifiedEvent(payload, event, event);
    await expect(processPaymentEvent(payload, stored.eventId)).rejects.toThrow('match');
    expect(
      await payload.findByID({
        collection: 'webhookEvents',
        id: stored.eventId,
        overrideAccess: true,
        depth: 0,
      }),
    ).toMatchObject({ status: 'failed', attempts: 1 });
    expect((await payment(record.id)).status).toBe('pending');
    expect(await level(who)).toBe(0);
  });

  it('recovers a verified payment when the original checkout response was lost', async () => {
    const who = await actor();
    const checkout = await startCheckout(payload, who.user, input(plan(0).id));
    const pending = await payment(checkout.paymentId);
    await payload.update({
      collection: 'payments',
      id: pending.id,
      overrideAccess: true,
      data: { providerPaymentId: null, checkoutUrl: null },
    });
    const event = {
      eventId: `payment-test-${run}-lost-${pending.id}`,
      provider: 'fake' as const,
      paymentId: pending.id,
      providerPaymentId: `fake_${pending.id}`,
      status: 'succeeded' as const,
      amount: pending.amount,
      currency: pending.currency,
    };
    const stored = await storeVerifiedEvent(payload, event, event);
    await processPaymentEvent(payload, stored.eventId);
    expect(await payment(pending.id)).toMatchObject({
      status: 'succeeded',
      providerPaymentId: event.providerPaymentId,
    });
    expect(await level(who)).toBe(1);
  });

  it('lets an artist refund through the provider interface and processes the normalized refund job', async () => {
    const who = await actor();
    const artist = await actor('ru', 'artist');
    const checkout = await buy(who, 0);
    await runPaymentAction('refund', { paymentId: checkout.paymentId }, artist.headers);
    const eventId = `refund_${createHash('sha256').update(`refund:${checkout.paymentId}`).digest('hex')}`;
    const event = (
      await payload.find({
        collection: 'webhookEvents',
        overrideAccess: true,
        depth: 0,
        limit: 1,
        where: { eventId: { equals: eventId } },
      })
    ).docs[0];
    if (!event) throw new Error('Missing normalized refund event');
    await runWebhookJob(payload, event.id);
    expect((await payment(checkout.paymentId)).status).toBe('refunded');
    expect(await level(who)).toBe(0);
  });

  it('gates gifts, redeems a paid gift once under contention and revokes it on refund', async () => {
    const buyer = await actor();
    const recipients = [await actor('uk'), await actor()];
    await expect(
      startCheckout(payload, buyer.user, input(plan(1).id, { gift: true })),
    ).rejects.toMatchObject({ code: 'disabled', status: 404 });
    Reflect.set(features, 'giftSubscriptions', true);
    try {
      const checkout = await buy(buyer, 1, { gift: true });
      expect(await level(buyer)).toBe(0);
      const gift = (
        await payload.find({
          collection: 'giftSubscriptions',
          overrideAccess: true,
          depth: 0,
          limit: 1,
          where: { payment: { equals: checkout.paymentId } },
        })
      ).docs[0];
      if (!gift) throw new Error('Missing paid gift');
      const results = await Promise.allSettled(
        recipients.map((who) => runPaymentAction('redeem-gift', { code: gift.code }, who.headers)),
      );
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      const winner = recipients[results.findIndex((result) => result.status === 'fulfilled')];
      if (!winner) throw new Error('Missing gift recipient');
      expect(await level(winner)).toBe(2);
      await runPaymentAction('redeem-gift', { code: gift.code }, winner.headers);
      expect(
        (
          await payload.count({
            collection: 'subscriptions',
            overrideAccess: true,
            where: { user: { equals: winner.user.id } },
          })
        ).totalDocs,
      ).toBe(1);
      await simulatePayment(payload, buyer.user, {
        paymentId: checkout.paymentId,
        status: 'refunded',
      });
      expect(await level(winner)).toBe(0);
      expect(
        (
          await payload.findByID({
            collection: 'giftSubscriptions',
            id: gift.id,
            overrideAccess: true,
            depth: 0,
          })
        ).revoked,
      ).toBe(true);
    } finally {
      Reflect.set(features, 'giftSubscriptions', false);
    }
  });
});
