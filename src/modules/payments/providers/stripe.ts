import { z } from 'zod';

import { checkoutIntentSchema, PaymentProviderError } from '../types';

import { equalSignature, hmac, parseJson, webhookBody } from './shared';

import type {
  CheckoutIntent,
  CheckoutResult,
  NormalizedPaymentEvent,
  PaymentProvider,
  RefundIntent,
  RefundResult,
} from '../types';

const stripeId = z.string().regex(/^[a-z\d_]{1,255}$/iu);
const metadata = z.object({
  paymentId: z.coerce.number().int().positive(),
  source: z.enum(['checkout', 'renewal']),
});
const paymentIntentSchema = z.object({
  id: stripeId,
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.literal('eur'),
  status: z.string(),
  metadata,
  customer: stripeId.nullish(),
  payment_method: stripeId.nullish(),
  livemode: z.boolean(),
});
const sessionSchema = z.object({
  id: stripeId,
  url: z.url().nullish(),
  amount_total: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.literal('eur'),
  metadata,
  payment_status: z.string(),
  payment_intent: stripeId.nullish(),
  livemode: z.boolean(),
});

export class StripeProvider implements PaymentProvider {
  readonly name = 'stripe';
  constructor(
    private readonly secretKey: string,
    private readonly webhookSecret: string,
    private readonly testMode = true,
  ) {}
  supportsCurrency(currency: string) {
    return currency === 'EUR';
  }
  private async request(path: string, values?: URLSearchParams, idempotencyKey?: string) {
    if (!this.secretKey) throw new PaymentProviderError('configuration');
    try {
      const response = await fetch(`https://api.stripe.com/v1/${path}`, {
        method: values ? 'POST' : 'GET',
        headers: {
          authorization: `Bearer ${this.secretKey}`,
          'stripe-version': '2026-11-18.endive',
          ...(values ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
          ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
        },
        ...(values ? { body: values.toString() } : {}),
        signal: AbortSignal.timeout(8_000),
      });
      const result: unknown = await response.json();
      if (response.ok) return result;
      if (response.status === 402 && path === 'payment_intents') {
        const failure = z
          .object({ error: z.object({ payment_intent: paymentIntentSchema }) })
          .safeParse(result);
        if (failure.success) return failure.data.error.payment_intent;
      }
      throw new PaymentProviderError('unavailable');
    } catch (error) {
      if (error instanceof PaymentProviderError) throw error;
      throw new PaymentProviderError('unavailable');
    }
  }
  private checkMode(live: boolean) {
    if (live === this.testMode) throw new PaymentProviderError('verification');
  }
  private normalize(
    intent: z.infer<typeof paymentIntentSchema>,
    eventId: string,
  ): NormalizedPaymentEvent {
    this.checkMode(intent.livemode);
    return {
      eventId,
      provider: this.name,
      paymentId: intent.metadata.paymentId,
      providerPaymentId: intent.id,
      status:
        intent.status === 'succeeded'
          ? 'succeeded'
          : ['requires_payment_method', 'canceled', 'requires_action'].includes(intent.status)
            ? 'failed'
            : 'pending',
      amount: intent.amount,
      currency: 'EUR',
      ...(intent.customer && intent.payment_method
        ? { paymentMethodId: `${intent.customer}:${intent.payment_method}` }
        : {}),
    };
  }
  async createCheckout(input: CheckoutIntent): Promise<CheckoutResult> {
    const intent = checkoutIntentSchema.parse(input);
    if (!this.supportsCurrency(intent.currency)) throw new PaymentProviderError('unsupported');
    const values = new URLSearchParams({
      mode: 'payment',
      success_url: intent.returnUrl,
      cancel_url: intent.returnUrl,
      customer_email: intent.customerEmail,
      customer_creation: intent.recurring ? 'always' : 'if_required',
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': String(intent.amount),
      'line_items[0][price_data][product_data][name]': intent.description,
      'line_items[0][quantity]': '1',
      'metadata[paymentId]': String(intent.paymentId),
      'metadata[source]': 'checkout',
      'payment_intent_data[metadata][paymentId]': String(intent.paymentId),
      'payment_intent_data[metadata][source]': 'checkout',
    });
    if (intent.recurring) values.set('payment_intent_data[setup_future_usage]', 'off_session');
    const session = sessionSchema.parse(
      await this.request('checkout/sessions', values, intent.idempotencyKey),
    );
    this.checkMode(session.livemode);
    if (!session.url) throw new PaymentProviderError('unavailable');
    return { providerPaymentId: session.id, checkoutUrl: session.url };
  }
  async createSubscription(input: CheckoutIntent): Promise<CheckoutResult> {
    const intent = checkoutIntentSchema.parse(input);
    if (!this.supportsCurrency(intent.currency)) throw new PaymentProviderError('unsupported');
    const method = /^([a-z\d_]+):([a-z\d_]+)$/iu.exec(intent.paymentMethodId ?? '');
    const customer = method?.[1],
      paymentMethod = method?.[2];
    if (!customer?.startsWith('cus_') || !paymentMethod?.startsWith('pm_'))
      throw new PaymentProviderError('validation');
    const values = new URLSearchParams({
      amount: String(intent.amount),
      currency: 'eur',
      customer,
      payment_method: paymentMethod,
      off_session: 'true',
      confirm: 'true',
      description: intent.description,
      'metadata[paymentId]': String(intent.paymentId),
      'metadata[source]': 'renewal',
      'allowed_payment_method_types[0]': 'card',
    });
    const payment = paymentIntentSchema.parse(
      await this.request('payment_intents', values, intent.idempotencyKey),
    );
    return {
      providerPaymentId: payment.id,
      checkoutUrl: intent.returnUrl,
      event: this.normalize(payment, `payment_intent.${payment.status}:${payment.id}`),
    };
  }
  async cancelSubscription(_providerSubscriptionId: string, _idempotencyKey: string) {
    // The portal schedules off-session charges; Stripe has no independent subscription to cancel.
  }
  async refund(intent: RefundIntent): Promise<RefundResult> {
    stripeId.parse(intent.providerPaymentId);
    const paymentId = intent.providerPaymentId.startsWith('cs_')
      ? sessionSchema.parse(await this.request(`checkout/sessions/${intent.providerPaymentId}`))
          .payment_intent
      : intent.providerPaymentId;
    if (!paymentId?.startsWith('pi_')) throw new PaymentProviderError('validation');
    const refund = z.object({ id: stripeId, status: z.string() }).parse(
      await this.request(
        'refunds',
        new URLSearchParams({
          payment_intent: paymentId,
          amount: String(intent.amount),
          'metadata[paymentId]': String(intent.paymentId),
        }),
        intent.idempotencyKey,
      ),
    );
    return {
      providerRefundId: refund.id,
      status: refund.status === 'succeeded' ? 'succeeded' : 'pending',
      ...(refund.status === 'succeeded'
        ? {
            event: {
              eventId: `refund:${refund.id}`,
              provider: this.name,
              paymentId: intent.paymentId,
              providerPaymentId: intent.providerPaymentId,
              status: 'refunded' as const,
              amount: intent.amount,
              currency: intent.currency,
            },
          }
        : {}),
    };
  }
  async parseWebhook(request: Request): Promise<NormalizedPaymentEvent> {
    if (!this.webhookSecret) throw new PaymentProviderError('configuration');
    const body = await webhookBody(request);
    const parts = (request.headers.get('stripe-signature') ?? '').split(',');
    const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2) ?? '';
    const signatures = parts.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3));
    if (
      !/^\d+$/u.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp) * 1000) > 300_000 ||
      !signatures.some((signature) =>
        equalSignature(signature, hmac(this.webhookSecret, `${timestamp}.${body}`)),
      )
    )
      throw new PaymentProviderError('verification');
    const event = z
      .object({
        id: stripeId,
        type: z.string(),
        livemode: z.boolean(),
        data: z.object({ object: z.unknown() }),
      })
      .parse(parseJson(body));
    this.checkMode(event.livemode);
    if (
      [
        'checkout.session.completed',
        'checkout.session.async_payment_succeeded',
        'checkout.session.async_payment_failed',
        'checkout.session.expired',
      ].includes(event.type)
    ) {
      const session = sessionSchema.parse(event.data.object);
      this.checkMode(session.livemode);
      const payment = session.payment_intent
        ? paymentIntentSchema.parse(await this.request(`payment_intents/${session.payment_intent}`))
        : undefined;
      if (payment) this.checkMode(payment.livemode);
      return {
        eventId: event.id,
        provider: this.name,
        paymentId: session.metadata.paymentId,
        providerPaymentId: session.id,
        amount: session.amount_total,
        currency: 'EUR',
        status:
          session.payment_status === 'paid'
            ? 'succeeded'
            : ['checkout.session.async_payment_failed', 'checkout.session.expired'].includes(
                  event.type,
                )
              ? 'failed'
              : 'pending',
        ...(payment?.customer && payment.payment_method
          ? { paymentMethodId: `${payment.customer}:${payment.payment_method}` }
          : {}),
      };
    }
    if (
      [
        'payment_intent.succeeded',
        'payment_intent.payment_failed',
        'payment_intent.canceled',
      ].includes(event.type)
    ) {
      const payment = paymentIntentSchema.parse(event.data.object);
      if (payment.metadata.source !== 'renewal') throw new PaymentProviderError('unsupported');
      return this.normalize(payment, event.id);
    }
    if (event.type === 'charge.refunded') {
      const charge = z
        .object({ payment_intent: stripeId, refunded: z.boolean() })
        .parse(event.data.object);
      if (!charge.refunded) throw new PaymentProviderError('unsupported');
      const payment = paymentIntentSchema.parse(
        await this.request(`payment_intents/${charge.payment_intent}`),
      );
      const result = this.normalize(payment, event.id);
      if (payment.metadata.source === 'checkout') {
        const sessions = z
          .object({ data: z.array(sessionSchema) })
          .parse(
            await this.request(
              `checkout/sessions?payment_intent=${encodeURIComponent(payment.id)}&limit=1`,
            ),
          );
        const session = sessions.data[0];
        if (!session || session.metadata.paymentId !== payment.metadata.paymentId)
          throw new PaymentProviderError('verification');
        this.checkMode(session.livemode);
        result.providerPaymentId = session.id;
      }
      return { ...result, status: 'refunded' };
    }
    throw new PaymentProviderError('unsupported');
  }
}
