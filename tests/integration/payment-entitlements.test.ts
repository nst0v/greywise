import { randomBytes, randomUUID } from 'node:crypto';

import { sql } from '@payloadcms/db-postgres';
import { createLocalReq } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getPayloadClient } from '@/lib/payload';
import { getLevel } from '@/modules/entitlements';
import { transitionSubscription } from '@/modules/payments/state';

import type { Subscription, User } from '@/payload-types';
import type { CollectionSlug, Payload } from 'payload';

let payload: Payload;
let user: User;
let plan: number;
const refs: { collection: CollectionSlug; id: number }[] = [];
const now = Date.now();
const at = new Date(now).toISOString();
const periodStart = new Date(now - 86_400_000).toISOString();
const periodEnd = new Date(now + 31 * 86_400_000).toISOString();
beforeAll(async () => {
  payload = await getPayloadClient();
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  user = await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { authInternal: true, skipPasswordBreachCheck: true },
    data: {
      nickname: `entitle_${suffix}`,
      email: `entitle-${suffix}@example.invalid`,
      password: randomBytes(32).toString('base64url'),
      roles: ['fan'],
      locale: 'ru',
      currency: 'EUR',
      timezone: 'Europe/Moscow',
      _verified: true,
    },
  });
  refs.push({ collection: 'users', id: user.id });
  const created = await payload.create({
    collection: 'plans',
    overrideAccess: true,
    data: {
      code: `property-${suffix}`,
      name: 'Проверка прав',
      level: 2,
      isActive: true,
      prices: [{ currency: 'EUR', interval: 'month', amount: 499 }],
    },
  });
  plan = created.id;
  refs.push({ collection: 'plans', id: plan });
}, 30_000);
afterAll(async () => {
  if (!payload) return;
  try {
    await payload.db.drizzle.execute(
      sql`DELETE FROM payload_jobs WHERE task_slug='account-anonymize' AND input->>'userId'=${String(user.id)}`,
    );
    for (const ref of refs.reverse())
      await payload.delete({ ...ref, overrideAccess: true, depth: 0 });
  } finally {
    await payload.destroy();
  }
}, 30_000);

async function assertRoleMatchesLevel() {
  const current = await payload.findByID({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    depth: 0,
  });
  const req = await createLocalReq({ user: current }, payload);
  const level = await getLevel(req);
  expect(current.roles.includes('vip')).toBe(level > 0);
  expect([0, 2]).toContain(level);
  return level;
}

describe('payment entitlement invariant on PostgreSQL', () => {
  it('keeps the derived VIP role equal to the entitlement after random event sequences', async () => {
    let seed = 81173;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed;
    }
    for (let sequence = 0; sequence < 18; sequence += 1) {
      let subscription: Subscription = await payload.create({
        collection: 'subscriptions',
        overrideAccess: true,
        data: {
          user: user.id,
          plan,
          status: 'pending',
          provider: 'fake',
          interval: 'month',
          currency: 'EUR',
          amount: 499,
        },
      });
      refs.push({ collection: 'subscriptions', id: subscription.id });
      await assertRoleMatchesLevel();
      for (let step = 0; step < 5; step += 1) {
        const type = (['paymentSucceeded', 'paymentFailed', 'cancel', 'expire', 'refund'] as const)[
          random() % 5
        ];
        if (!type) throw new Error('Missing generated event.');
        const event =
          type === 'paymentSucceeded'
            ? { type, periodStart, periodEnd, at }
            : { type, at: type === 'expire' ? new Date(now + 40 * 86_400_000).toISOString() : at };
        const result = transitionSubscription(subscription, event);
        if (result.ok && result.changed) {
          subscription = await payload.update({
            collection: 'subscriptions',
            id: subscription.id,
            overrideAccess: true,
            data: result.state,
          });
        }
        await assertRoleMatchesLevel();
      }
      await payload.delete({
        collection: 'subscriptions',
        id: subscription.id,
        overrideAccess: true,
      });
      refs.pop();
      expect(await assertRoleMatchesLevel()).toBe(0);
    }
  }, 60_000);

  it('retains canceled access, keeps grace access and immediately revokes refunded access', async () => {
    const subscription = await payload.create({
      collection: 'subscriptions',
      overrideAccess: true,
      data: {
        user: user.id,
        plan,
        status: 'active',
        provider: 'fake',
        interval: 'month',
        currency: 'EUR',
        amount: 499,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });
    refs.push({ collection: 'subscriptions', id: subscription.id });
    expect(await assertRoleMatchesLevel()).toBe(2);
    await payload.update({
      collection: 'subscriptions',
      id: subscription.id,
      overrideAccess: true,
      data: { status: 'canceled', cancelAtPeriodEnd: true },
    });
    expect(await assertRoleMatchesLevel()).toBe(2);
    await payload.update({
      collection: 'subscriptions',
      id: subscription.id,
      overrideAccess: true,
      data: {
        status: 'pastDue',
        currentPeriodEnd: at,
        graceEndsAt: new Date(now + 3 * 86_400_000).toISOString(),
      },
    });
    expect(await assertRoleMatchesLevel()).toBe(2);
    await payload.update({
      collection: 'subscriptions',
      id: subscription.id,
      overrideAccess: true,
      data: { status: 'expired', graceEndsAt: null },
    });
    expect(await assertRoleMatchesLevel()).toBe(0);
  });

  it('updates the role when plan eligibility changes and when an account is blocked or restored', async () => {
    const subscription = await payload.create({
      collection: 'subscriptions',
      overrideAccess: true,
      data: {
        user: user.id,
        plan,
        status: 'active',
        provider: 'fake',
        interval: 'month',
        currency: 'EUR',
        amount: 499,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });
    refs.push({ collection: 'subscriptions', id: subscription.id });
    expect(await assertRoleMatchesLevel()).toBe(2);
    for (const data of [{ isActive: false }, { isActive: true }, { level: 0 }, { level: 2 }]) {
      await payload.update({ collection: 'plans', id: plan, overrideAccess: true, data });
      expect(await assertRoleMatchesLevel()).toBe(
        'isActive' in data ? (data.isActive ? 2 : 0) : data.level,
      );
    }
    for (const field of ['bannedAt', 'deletedAt', 'anonymizedAt'] as const) {
      const blocked = await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { authInternal: true },
        data: { [field]: new Date().toISOString() },
      });
      expect(blocked.roles).not.toContain('vip');
      expect(await assertRoleMatchesLevel()).toBe(0);
      const restored = await payload.update({
        collection: 'users',
        id: user.id,
        overrideAccess: true,
        context: { authInternal: true },
        data: { [field]: null },
      });
      expect(restored.roles).toContain('vip');
      expect(await assertRoleMatchesLevel()).toBe(2);
    }
  });

  it('rejects deleting a plan referenced by a subscription or a gift with a localized conflict', async () => {
    await expect(
      payload.delete({ collection: 'plans', id: plan, overrideAccess: true }),
    ).rejects.toMatchObject({ status: 409 });
    const other = await payload.create({
      collection: 'plans',
      overrideAccess: true,
      data: {
        code: `gift-plan-${randomUUID()}`,
        name: 'План для подарка',
        level: 1,
        prices: [{ currency: 'EUR', interval: 'month', amount: 199 }],
      },
    });
    refs.push({ collection: 'plans', id: other.id });
    const gift = await payload.create({
      collection: 'giftSubscriptions',
      overrideAccess: true,
      data: { buyer: user.id, plan: other.id, months: 1, code: randomUUID() },
    });
    refs.push({ collection: 'giftSubscriptions', id: gift.id });
    await expect(
      payload.delete({ collection: 'plans', id: other.id, overrideAccess: true, locale: 'uk' }),
    ).rejects.toMatchObject({ status: 409 });
    expect(await assertRoleMatchesLevel()).toBe(2);
  });
});
