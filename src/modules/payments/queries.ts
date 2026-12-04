import 'server-only';

import { createLocalReq } from 'payload';
import { z } from 'zod';

import { isEnabled } from '@/config/features';
import { currencies, type Currency, type Locale } from '@/i18n/config';
import { getPayloadClient } from '@/lib/payload';
import { requireUser } from '@/modules/auth/guards';

import { resolveProduct } from './checkout';
import { proratedUpgrade } from './state';

import type { Plan } from '@/payload-types';

export type PlanView = Pick<
  Plan,
  'id' | 'code' | 'name' | 'tagline' | 'level' | 'prices' | 'perks'
>;
export type CheckoutItem = {
  kind: 'subscription' | 'course' | 'order';
  productId: number;
  title: string;
  amount: number;
  currency: Currency;
  interval: 'month' | 'year';
  tariffId?: string;
  upgrade: boolean;
};

export const checkoutQuery = z.object({
  kind: z.enum(['subscription', 'course', 'order']).default('subscription'),
  productId: z.coerce.number().int().positive(),
  currency: z.enum(currencies).optional(),
  interval: z.enum(['month', 'year']).default('month'),
  tariff: z.string().max(64).optional(),
  upgrade: z.enum(['1', '0']).optional(),
});

export async function getPricing(locale: Locale, headers: Headers) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers });
  const result = await payload.find({
    collection: 'plans',
    overrideAccess: false,
    depth: 0,
    locale,
    fallbackLocale: false,
    limit: 100,
    sort: 'level',
    where: { isActive: { equals: true } },
    select: { code: true, name: true, tagline: true, level: true, prices: true, perks: true },
  });
  return {
    plans: result.docs.filter((plan) => Boolean(plan.name?.trim())),
    currency: user?.currency ?? 'EUR',
  };
}

export async function getPaymentViewer(headers: Headers) {
  return requireUser(headers);
}

export async function getCheckoutItem(
  locale: Locale,
  query: z.infer<typeof checkoutQuery>,
  headers: Headers,
): Promise<CheckoutItem | null> {
  const { payload, user, req } = await requireUser(headers);
  const currency = query.currency ?? user.currency ?? 'EUR';
  const base = {
    kind: query.kind,
    productId: query.productId,
    currency,
    interval: query.interval,
    upgrade: query.upgrade === '1',
  };
  const product = await resolveProduct(req, {
    kind: query.kind,
    productId: query.productId,
    currency,
    interval: query.interval,
    locale,
    tariffId: query.tariff,
    gift: false,
  });
  let amount = product.amount;
  if (base.upgrade && query.kind === 'subscription' && 'plan' in product && product.plan) {
    const current = (
      await payload.find({
        collection: 'subscriptions',
        req,
        overrideAccess: false,
        depth: 1,
        limit: 1,
        where: {
          user: { equals: user.id },
          status: { equals: 'active' },
          currentPeriodEnd: { greater_than: new Date().toISOString() },
        },
      })
    ).docs[0];
    const oldPlan = current && typeof current.plan !== 'number' ? current.plan : undefined;
    if (
      !current ||
      !oldPlan ||
      product.plan.level <= oldPlan.level ||
      current.currency !== currency ||
      current.interval !== query.interval ||
      !current.currentPeriodStart ||
      !current.currentPeriodEnd
    )
      return null;
    amount = proratedUpgrade(
      current.amount,
      amount,
      current.currentPeriodStart,
      current.currentPeriodEnd,
      new Date().toISOString(),
    );
  }
  return {
    ...base,
    title: product.title,
    amount,
    ...('tariffId' in product ? { tariffId: product.tariffId } : {}),
  };
}

export async function getOwnPayment(id: number, headers: Headers) {
  const { payload, req } = await requireUser(headers);
  return payload.findByID({
    collection: 'payments',
    id,
    req,
    overrideAccess: false,
    depth: 0,
    select: {
      amount: true,
      currency: true,
      status: true,
      provider: true,
      subscription: true,
      course: true,
      order: true,
      createdAt: true,
    },
  });
}

export async function getBilling(locale: Locale, headers: Headers, page: number) {
  const { payload, user, req } = await requireUser(headers);
  const [subscriptions, payments, pricing, gifts] = await Promise.all([
    payload.find({
      collection: 'subscriptions',
      req,
      user,
      overrideAccess: false,
      locale,
      depth: 1,
      limit: 20,
      sort: '-createdAt',
      where: { and: [{ user: { equals: user.id } }, { status: { not_equals: 'expired' } }] },
    }),
    payload.find({
      collection: 'payments',
      req,
      user,
      overrideAccess: false,
      locale,
      depth: 0,
      limit: 10,
      page,
      sort: '-createdAt',
      where: { user: { equals: user.id } },
      select: { amount: true, currency: true, status: true, provider: true, createdAt: true },
    }),
    getPricing(locale, headers),
    isEnabled('giftSubscriptions')
      ? payload.find({
          collection: 'giftSubscriptions',
          req,
          overrideAccess: false,
          depth: 0,
          limit: 20,
          sort: '-createdAt',
          where: { buyer: { equals: user.id } },
        })
      : null,
  ]);
  return {
    timezone: user.timezone ?? 'UTC',
    subscriptions: subscriptions.docs,
    payments: payments.docs,
    page,
    hasNextPage: payments.hasNextPage,
    plans: pricing.plans,
    gifts: gifts?.docs ?? [],
  };
}

export async function getMyCourses(locale: Locale, headers: Headers, page: number) {
  const { payload, user } = await requireUser(headers);
  const req = await createLocalReq({ user, locale }, payload);
  const now = new Date().toISOString();
  return payload.find({
    collection: 'courseEnrollments',
    req,
    overrideAccess: false,
    locale,
    depth: 1,
    page,
    limit: 12,
    where: {
      and: [
        { user: { equals: user.id } },
        { grantedAt: { less_than_equal: now } },
        { or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now } }] },
      ],
    },
    sort: '-grantedAt',
    populate: { courses: { title: true, slug: true } },
  });
}
