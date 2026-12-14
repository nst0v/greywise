import 'server-only';

import { createHash, randomUUID } from 'node:crypto';

import { isEnabled } from '@/config/features';
import { env } from '@/lib/env';
import { hasCourse } from '@/modules/entitlements';
import { getSitePolicy } from '@/modules/settings/runtime';

import { quoteOrder } from './orders';
import { reservePromo } from './promos';
import { paymentManager } from './provider';
import { checkoutSchema, PaymentError, paymentMetadataSchema } from './schema';
import { addBillingPeriod, proratedUpgrade } from './state';
import { paymentTransaction, relationId } from './transaction';

import type { CheckoutInput, PaymentMetadata } from './schema';
import type { Payment, User } from '@/payload-types';
import type { Payload, PayloadRequest } from 'payload';

function requireCheckoutEnabled(kind: CheckoutInput['kind']) {
  if (kind === 'subscription') return;
  if (env.PAYMENTS_MODE !== 'test') throw new PaymentError('disabled', 404);
  const enabled =
    kind === 'course' ? isEnabled('courses') : isEnabled('shop') && isEnabled('shopCheckout');
  if (!enabled) throw new PaymentError('disabled', 404);
}

export async function resolveProduct(
  req: PayloadRequest,
  input: Pick<
    CheckoutInput,
    'kind' | 'productId' | 'currency' | 'interval' | 'locale' | 'tariffId' | 'gift'
  >,
) {
  requireCheckoutEnabled(input.kind);
  const { payload } = req;
  const policy = await getSitePolicy();
  const feature =
    input.kind === 'subscription' ? 'vip' : input.kind === 'course' ? 'courses' : 'shop';
  if (policy.maintenanceMode || !policy.features[feature]) throw new PaymentError('disabled', 404);
  if (input.kind === 'subscription' && !isEnabled('vip')) throw new PaymentError('disabled', 404);
  if (input.gift && (input.kind !== 'subscription' || !isEnabled('giftSubscriptions')))
    throw new PaymentError('disabled', 404);
  if (input.kind === 'subscription') {
    const plan = await payload.findByID({
      collection: 'plans',
      id: input.productId,
      req,
      overrideAccess: false,
      depth: 0,
      locale: input.locale,
    });
    const price = plan.prices.find(
      (row) => row.currency === input.currency && row.interval === input.interval,
    );
    if (!plan.isActive || !price || plan.level < 1) throw new PaymentError('missing', 404);
    return { title: plan.name, amount: price.amount, plan };
  }
  if (input.kind === 'course') {
    const course = await payload.findByID({
      collection: 'courses',
      id: input.productId,
      req,
      overrideAccess: false,
      depth: 0,
      locale: input.locale,
    });
    if (
      !course.nativeCheckoutEnabled ||
      course.status !== 'available' ||
      course._status !== 'published'
    )
      throw new PaymentError('missing', 404);
    const tariff = input.tariffId
      ? course.tariffs?.find((row) => row.id === input.tariffId)
      : course.tariffs?.find((row) => row.status === 'available');
    const price = tariff?.prices?.find((row) => row.currency === input.currency);
    if (!tariff || tariff.status !== 'available' || tariff.seatsLeft === 0 || !price)
      throw new PaymentError('missing', 404);
    if (await hasCourse(req, course.id)) throw new PaymentError('conflict', 409);
    const { getLevel } = await import('@/modules/entitlements');
    const level = await getLevel(req);
    const vip = level > 0 && level >= (course.minLevelDiscount ?? 0);
    return {
      title: `${course.title} · ${tariff.name}`,
      amount: vip && price.vipAmount != null ? price.vipAmount : price.amount,
      tariffId: tariff.id ?? undefined,
    };
  }
  const order = await payload.findByID({
    collection: 'orders',
    id: input.productId,
    req,
    overrideAccess: false,
    depth: 0,
  });
  if (
    !req.user ||
    relationId(order.user) !== req.user.id ||
    order.status !== 'pending' ||
    order.currency !== input.currency
  )
    throw new PaymentError('conflict', 409);
  if (
    !order.cart ||
    !order.reservationExpiresAt ||
    Date.parse(order.reservationExpiresAt) <= Date.now()
  )
    throw new PaymentError('conflict', 409);
  const orderData = await quoteOrder(req, order);
  return { title: order.number, amount: orderData.total, orderData };
}

export async function startCheckout(payload: Payload, user: User, raw: unknown) {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) throw new PaymentError('validation');
  const input = parsed.data;
  requireCheckoutEnabled(input.kind);
  const intentKey = createHash('sha256')
    .update(
      JSON.stringify([
        input.kind,
        input.productId,
        input.interval,
        input.currency,
        input.tariffId ?? '',
        input.promoCode ?? '',
        input.gift,
        input.upgrade,
      ]),
    )
    .digest('hex');
  const idempotencyKey = createHash('sha256')
    .update(`${user.id}:${input.idempotencyKey}`)
    .digest('hex');
  const payment = await paymentTransaction(payload, user, async (req, db) => {
    const existing = await payload.find({
      collection: 'payments',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      where: { user: { equals: user.id }, idempotencyKey: { equals: idempotencyKey } },
    });
    if (existing.docs[0]) {
      if (existing.docs[0].intentKey !== intentKey) throw new PaymentError('conflict', 409);
      return existing.docs[0];
    }
    const pending = await payload.find({
      collection: 'payments',
      req,
      overrideAccess: true,
      depth: 0,
      limit: 1,
      sort: '-createdAt',
      where: {
        user: { equals: user.id },
        intentKey: { equals: intentKey },
        status: { equals: 'pending' },
        expiresAt: { greater_than: new Date().toISOString() },
      },
    });
    if (pending.docs[0]) return pending.docs[0];
    const product = await resolveProduct(req, input);
    if ('orderData' in product && product.orderData)
      await payload.update({
        collection: 'orders',
        id: input.productId,
        req,
        overrideAccess: true,
        depth: 0,
        data: product.orderData,
      });
    const provider = paymentManager.forCurrency(input.currency);
    let amount = product.amount;
    const metadata: PaymentMetadata = {
      kind: input.kind,
      productId: input.productId,
      interval: input.interval,
      title: product.title,
      locale: input.locale,
      baseAmount: amount,
      gift: input.gift,
      ...('tariffId' in product && product.tariffId ? { tariffId: product.tariffId } : {}),
      ...('orderData' in product && product.orderData?.promo
        ? { promoId: relationId(product.orderData.promo) }
        : {}),
    };
    let subscriptionId: number | undefined;
    if (input.kind === 'subscription' && 'plan' in product && product.plan) {
      if (!input.gift) {
        const pendingSubscription = await payload.count({
          collection: 'subscriptions',
          req,
          overrideAccess: true,
          where: { user: { equals: user.id }, status: { equals: 'pending' } },
        });
        if (pendingSubscription.totalDocs) throw new PaymentError('conflict', 409);
        const subscriptions = await payload.find({
          collection: 'subscriptions',
          req,
          overrideAccess: false,
          depth: 1,
          limit: 1,
          where: {
            user: { equals: user.id },
            status: { in: ['active', 'pastDue', 'canceled'] },
            or: [
              { currentPeriodEnd: { greater_than: new Date().toISOString() } },
              { graceEndsAt: { greater_than: new Date().toISOString() } },
            ],
          },
        });
        const current = subscriptions.docs[0];
        if (current) {
          const pendingUpgrade = await payload.count({
            collection: 'payments',
            req,
            overrideAccess: true,
            where: {
              user: { equals: user.id },
              subscription: { equals: current.id },
              status: { equals: 'pending' },
            },
          });
          if (pendingUpgrade.totalDocs) throw new PaymentError('conflict', 409);
          if (
            current.status === 'pastDue' &&
            !input.upgrade &&
            current.currency === input.currency &&
            (current.nextInterval ?? current.interval) === input.interval &&
            relationId(current.nextPlan ?? current.plan) === product.plan.id &&
            current.currentPeriodEnd
          ) {
            metadata.periodStart = new Date(
              Math.min(Date.now(), Date.parse(current.currentPeriodEnd)),
            ).toISOString();
            metadata.periodEnd = addBillingPeriod(current.currentPeriodEnd, input.interval);
            subscriptionId = current.id;
          } else {
            const oldPlan = typeof current.plan === 'number' ? undefined : current.plan;
            if (
              !input.upgrade ||
              current.status !== 'active' ||
              !oldPlan ||
              product.plan.level <= oldPlan.level ||
              current.currency !== input.currency ||
              current.interval !== input.interval ||
              !current.currentPeriodStart ||
              !current.currentPeriodEnd
            )
              throw new PaymentError('conflict', 409);
            amount = proratedUpgrade(
              current.amount,
              amount,
              current.currentPeriodStart,
              current.currentPeriodEnd,
              new Date().toISOString(),
            );
            metadata.upgradeFrom = current.id;
            metadata.periodStart = current.currentPeriodStart;
            metadata.periodEnd = current.currentPeriodEnd;
            subscriptionId = current.id;
          }
        } else if (input.upgrade) throw new PaymentError('conflict', 409);
      }
      if (!input.gift && !subscriptionId) {
        const subscription = await payload.create({
          collection: 'subscriptions',
          req,
          overrideAccess: true,
          depth: 0,
          data: {
            user: user.id,
            plan: product.plan.id,
            provider: provider.name,
            providerSubscriptionId: randomUUID(),
            status: 'pending',
            interval: input.interval,
            currency: input.currency,
            amount,
          },
        });
        subscriptionId = subscription.id;
      }
    }
    if (input.promoCode) {
      if (input.upgrade || input.kind === 'order') throw new PaymentError('promo');
      const promo = await reservePromo(
        req,
        db,
        input.promoCode,
        amount,
        input.currency,
        input.kind === 'subscription' ? input.productId : undefined,
      );
      amount = promo.amount;
      metadata.promoId = promo.promoId;
    }
    if (!Number.isSafeInteger(amount) || amount < 0) throw new PaymentError('validation');
    return payload.create({
      collection: 'payments',
      req,
      overrideAccess: true,
      depth: 0,
      data: {
        user: user.id,
        subscription: subscriptionId,
        ...(input.kind === 'course' ? { course: input.productId } : {}),
        ...(input.kind === 'order' ? { order: input.productId } : {}),
        provider: amount === 0 ? 'fake' : provider.name,
        idempotencyKey,
        intentKey,
        status: 'pending',
        amount,
        currency: input.currency,
        payload: metadata,
        expiresAt:
          'orderData' in product && product.orderData?.reservationExpiresAt
            ? product.orderData.reservationExpiresAt
            : new Date(Date.now() + 30 * 60_000).toISOString(),
      },
    });
  });
  return openProviderCheckout(payload, user, payment);
}

export async function openProviderCheckout(payload: Payload, user: User, payment: Payment) {
  const metadata = paymentMetadataSchema.parse(payment.payload);
  if (
    metadata.kind === 'order' &&
    (!isEnabled('shop') || !isEnabled('shopCheckout') || env.PAYMENTS_MODE !== 'test')
  )
    throw new PaymentError('disabled', 404);
  const resultUrl = `${env.NEXT_PUBLIC_SITE_URL}/${metadata.locale}/checkout/${payment.status === 'succeeded' ? 'success' : payment.status === 'pending' ? 'pending' : 'failed'}?payment=${payment.id}`;
  if (payment.status !== 'pending')
    return { ok: true as const, paymentId: payment.id, url: resultUrl };
  if (payment.amount === 0) {
    const providerPaymentId = `complimentary-${payment.id}`;
    await payload.update({
      collection: 'payments',
      id: payment.id,
      overrideAccess: true,
      data: { providerPaymentId },
    });
    const { storeVerifiedEvent } = await import('./webhooks');
    await storeVerifiedEvent(
      payload,
      {
        eventId: providerPaymentId,
        paymentId: payment.id,
        provider: 'fake',
        providerPaymentId,
        status: 'succeeded',
        amount: 0,
        currency: payment.currency,
      },
      { source: 'complimentary' },
    );
    return { ok: true as const, paymentId: payment.id, url: resultUrl };
  }
  if (payment.checkoutUrl)
    return { ok: true as const, paymentId: payment.id, url: payment.checkoutUrl };
  const result = await paymentManager.get(payment.provider).createCheckout({
    paymentId: payment.id,
    idempotencyKey: payment.idempotencyKey,
    amount: payment.amount,
    currency: payment.currency,
    description: metadata.title.slice(0, 128),
    returnUrl: resultUrl,
    customerEmail: user.email,
    recurring: metadata.kind === 'subscription' && !metadata.gift,
  });
  await paymentTransaction(payload, user, async (req) => {
    await payload.update({
      collection: 'payments',
      id: payment.id,
      req,
      overrideAccess: true,
      depth: 0,
      data: { providerPaymentId: result.providerPaymentId, checkoutUrl: result.checkoutUrl },
    });
  });
  if (result.event) {
    const { storeVerifiedEvent } = await import('./webhooks');
    await storeVerifiedEvent(payload, result.event, {
      source: 'checkout-api',
      event: result.event,
    });
  }
  return { ok: true as const, paymentId: payment.id, url: result.checkoutUrl };
}
