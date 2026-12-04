import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { getLevel } from '@/modules/entitlements';
import { maintainPayments } from '@/modules/payments/maintenance';
import { processPaymentEvent } from '@/modules/payments/processing';
import { renewSubscription } from '@/modules/payments/renewals';
import { userFactory } from '@/testing/factories/identity';

import type { Plan, Subscription, User } from '@/payload-types';
import type { Payload } from 'payload';

const run = Date.now();
const dayMs = 86_400_000;
let payload: Payload;
let plan: Plan;
const users: User[] = [];

async function createSubscription(extra: Partial<Subscription> = {}) {
  const user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: userFactory('ru', (run + users.length) % 1_000_000_000),
  });
  users.push(user);
  return payload.create({
    collection: 'subscriptions',
    overrideAccess: true,
    depth: 0,
    data: {
      user: user.id,
      plan: plan.id,
      status: 'active',
      provider: 'fake',
      interval: 'month',
      currency: 'EUR',
      amount: 199,
      paymentMethodId: `fake_method_${user.id}`,
      currentPeriodStart: new Date(Date.now() - 31 * dayMs).toISOString(),
      currentPeriodEnd: new Date(Date.now() - 3_600_000).toISOString(),
      ...extra,
    },
  });
}
async function current(id: number) {
  return payload.findByID({ collection: 'subscriptions', id, overrideAccess: true, depth: 0 });
}
async function messages(sub: Subscription) {
  return payload.find({
    collection: 'notifications',
    overrideAccess: true,
    depth: 0,
    limit: 10,
    where: {
      user: { equals: typeof sub.user === 'number' ? sub.user : sub.user.id },
      type: { in: ['renewal', 'dunning'] },
    },
  });
}
async function queuedRenewals(id: number) {
  const result = await payload.db.drizzle.execute(
    sql`SELECT count(*)::int AS count FROM payload_jobs WHERE task_slug='payment-renewal' AND input->>'subscriptionId'=${String(id)}`,
  );
  return result.rows[0]?.count;
}
async function level(sub: Subscription) {
  const user = await payload.findByID({
    collection: 'users',
    id: typeof sub.user === 'number' ? sub.user : sub.user.id,
    overrideAccess: true,
    depth: 0,
  });
  const result = await getLevel(await createLocalReq({ user }, payload));
  expect(user.roles.includes('vip')).toBe(result > 0);
  return result;
}
async function processRenewalEvent(paymentId: number | null) {
  if (!paymentId) throw new Error('Missing fixture renewal payment');
  const events = await payload.db.drizzle.execute(
    sql`SELECT id FROM webhook_events WHERE normalized_event->>'paymentId'=${String(paymentId)} ORDER BY id DESC LIMIT 1`,
  );
  const id: unknown = events.rows[0]?.id;
  if (typeof id !== 'number') throw new Error('Missing fixture renewal webhook');
  await processPaymentEvent(payload, id);
}
beforeAll(async () => {
  payload = await getPayloadClient();
  plan = await payload.create({
    collection: 'plans',
    overrideAccess: true,
    data: {
      code: `maintenance-${run}`,
      name: 'Подписка после паузы',
      level: 1,
      isActive: true,
      prices: [
        { currency: 'EUR', interval: 'month', amount: 199 },
        { currency: 'RUB', interval: 'month', amount: 19900 },
        { currency: 'UAH', interval: 'month', amount: 9900 },
      ],
    },
  });
}, 30_000);
afterAll(async () => {
  if (!payload) return;
  try {
    const userIds = users.map((user) => user.id);
    if (userIds.length) {
      const subscriptions = await payload.find({
        collection: 'subscriptions',
        overrideAccess: true,
        depth: 0,
        limit: 100,
        where: { user: { in: userIds } },
      });
      const payments = await payload.find({
        collection: 'payments',
        overrideAccess: true,
        depth: 0,
        limit: 100,
        where: { user: { in: userIds } },
      });
      const notifications = await payload.find({
        collection: 'notifications',
        overrideAccess: true,
        depth: 0,
        limit: 100,
        where: { user: { in: userIds } },
      });
      const values = (ids: number[]) =>
        ids.length
          ? sql.join(
              ids.map((id) => sql`${String(id)}`),
              sql`, `,
            )
          : sql`NULL`;
      const events = await payload.db.drizzle.execute(
        sql`SELECT id FROM webhook_events WHERE normalized_event->>'paymentId' IN (${values(payments.docs.map((payment) => payment.id))})`,
      );
      await payload.db.drizzle.execute(
        sql`DELETE FROM payload_jobs WHERE input->>'eventId' IN (${values(events.rows.map((row) => Number(row.id)))}) OR input->>'subscriptionId' IN (${values(subscriptions.docs.map((sub) => sub.id))}) OR input->>'notificationId' IN (${values(notifications.docs.map((notification) => notification.id))})`,
      );
      for (const row of events.rows)
        await payload.delete({
          collection: 'webhookEvents',
          id: Number(row.id),
          overrideAccess: true,
        });
      for (const collection of ['notifications', 'payments', 'subscriptions'] as const)
        await payload.delete({
          collection,
          overrideAccess: true,
          where: { user: { in: userIds } },
        });
      for (const user of users)
        await payload.delete({ collection: 'users', id: user.id, overrideAccess: true });
    }
    if (plan) await payload.delete({ collection: 'plans', id: plan.id, overrideAccess: true });
  } finally {
    await payload.destroy();
  }
}, 60_000);

describe('payment maintenance after outages', () => {
  it('starts grace at the actual due date, queues once and still lets the queued charge settle', async () => {
    const sub = await createSubscription();
    const now = new Date();
    await maintainPayments(payload, now);
    await maintainPayments(payload, now);
    expect(await current(sub.id)).toMatchObject({
      status: 'pastDue',
      renewalQueuedFor: sub.currentPeriodEnd,
      graceEndsAt: new Date(Date.parse(sub.currentPeriodEnd ?? '') + 3 * dayMs).toISOString(),
      dunningDay: 0,
    });
    expect((await messages(sub)).docs.map((message) => message.payload)).toEqual([
      expect.objectContaining({ kind: 'dunning0' }),
    ]);
    expect(await queuedRenewals(sub.id)).toBe(1);
    expect(await level(sub)).toBe(1);
    const paymentId = await renewSubscription(payload, sub.id, sub.currentPeriodEnd ?? '');
    expect(paymentId).toBeTypeOf('number');
    await processRenewalEvent(paymentId);
    expect((await current(sub.id)).status).toBe('active');
    expect(await level(sub)).toBe(1);
  });

  it('expires a long-overdue active subscription and catches up missed message records exactly once', async () => {
    const sub = await createSubscription({
      currentPeriodEnd: new Date(Date.now() - 4 * dayMs).toISOString(),
    });
    await maintainPayments(payload);
    await maintainPayments(payload);
    expect(await current(sub.id)).toMatchObject({ status: 'expired', dunningDay: 3 });
    const notices = await messages(sub);
    expect(notices.totalDocs).toBe(3);
    expect(notices.docs.map((message) => message.payload)).toEqual(
      expect.arrayContaining(
        ['dunning0', 'dunning1', 'dunning3'].map((kind) => expect.objectContaining({ kind })),
      ),
    );
    expect(await level(sub)).toBe(0);
    expect(await renewSubscription(payload, sub.id, sub.currentPeriodEnd ?? '')).toBeNull();
  });

  it('waits until a pause ends before starting grace and renews against the resume date', async () => {
    const paused = await createSubscription({
      pauseUntil: new Date(Date.now() + 12 * 3_600_000).toISOString(),
    });
    await maintainPayments(payload);
    expect(await current(paused.id)).toMatchObject({ status: 'active', graceEndsAt: null });
    expect((await messages(paused)).docs.map((message) => message.payload)).toEqual([
      expect.objectContaining({ kind: 'reminder' }),
    ]);
    expect(await level(paused)).toBe(0);
    const resumed = await createSubscription({
      currentPeriodEnd: new Date(Date.now() - 2 * dayMs).toISOString(),
      pauseUntil: new Date(Date.now() - 3_600_000).toISOString(),
    });
    await maintainPayments(payload);
    expect(await current(resumed.id)).toMatchObject({
      status: 'pastDue',
      graceEndsAt: new Date(Date.parse(resumed.pauseUntil ?? '') + 3 * dayMs).toISOString(),
      renewalQueuedFor: resumed.pauseUntil,
    });
    expect(await level(resumed)).toBe(1);
  });

  it('expires gifts and canceled subscriptions without scheduling charges or dunning', async () => {
    const gift = await createSubscription({ providerSubscriptionId: `gift:maintenance-${run}` });
    const canceled = await createSubscription({ status: 'canceled', cancelAtPeriodEnd: true });
    await maintainPayments(payload);
    for (const sub of [gift, canceled]) {
      expect((await current(sub.id)).status).toBe('expired');
      expect(await queuedRenewals(sub.id)).toBe(0);
      expect((await messages(sub)).totalDocs).toBe(0);
      expect(await level(sub)).toBe(0);
    }
  });

  it('never retries a failed charge by creating another payment during grace', async () => {
    const sub = await createSubscription();
    await maintainPayments(payload);
    const first = await renewSubscription(payload, sub.id, sub.currentPeriodEnd ?? '', 'failed');
    await processRenewalEvent(first);
    const retry = await renewSubscription(payload, sub.id, sub.currentPeriodEnd ?? '', 'succeeded');
    expect(retry).toBe(first);
    expect((await current(sub.id)).status).toBe('pastDue');
    expect(
      (
        await payload.count({
          collection: 'payments',
          overrideAccess: true,
          where: { subscription: { equals: sub.id } },
        })
      ).totalDocs,
    ).toBe(1);
  });
});
