import { z } from 'zod';

import { checkoutIntentSchema, PaymentProviderError } from '../types';

import {
  decimalAmount,
  parseDecimalAmount,
  parseJson,
  providerRequest,
  webhookBody,
} from './shared';

import type {
  CheckoutIntent,
  CheckoutResult,
  NormalizedPaymentEvent,
  PaymentProvider,
  RefundIntent,
  RefundResult,
} from '../types';

const objectId = z.string().regex(/^[a-z\d_-]{1,100}$/iu);
const money = z.object({ value: z.string(), currency: z.literal('RUB') });
const paymentSchema = z.object({
  id: objectId,
  status: z.enum(['pending', 'waiting_for_capture', 'succeeded', 'canceled']),
  amount: money,
  test: z.boolean(),
  metadata: z.object({ paymentId: z.coerce.number().int().positive() }),
  confirmation: z.object({ confirmation_url: z.url().optional() }).optional(),
  payment_method: z.object({ id: z.string(), saved: z.boolean().optional() }).optional(),
});
const refundSchema = z.object({
  id: objectId,
  payment_id: objectId,
  amount: money,
  status: z.enum(['pending', 'succeeded', 'canceled']),
});
export type FiscalReceipt = {
  customer: { email: string };
  items: {
    description: string;
    quantity: string;
    amount: { value: string; currency: 'RUB' };
    vat_code: number;
    payment_mode: 'full_payment';
    payment_subject: 'service';
  }[];
  tax_system_code?: number;
};
export type FiscalReceiptHook = (intent: CheckoutIntent) => FiscalReceipt | undefined;

export class YooKassaProvider implements PaymentProvider {
  readonly name = 'yookassa';
  constructor(
    private readonly shopId: string,
    private readonly secretKey: string,
    private readonly testMode = true,
    private readonly receipt?: FiscalReceiptHook,
  ) {}
  supportsCurrency(currency: string) {
    return currency === 'RUB';
  }
  private async request(path: string, method = 'GET', body?: unknown, idempotencyKey?: string) {
    if (!this.shopId || !this.secretKey) throw new PaymentProviderError('configuration');
    return providerRequest(`https://api.yookassa.ru/v3/${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${this.shopId}:${this.secretKey}`).toString('base64')}`,
        'content-type': 'application/json',
        ...(idempotencyKey ? { 'idempotence-key': idempotencyKey } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  private normalize(
    payment: z.infer<typeof paymentSchema>,
    eventId: string,
  ): NormalizedPaymentEvent {
    if (payment.test !== this.testMode) throw new PaymentProviderError('verification');
    return {
      eventId,
      provider: this.name,
      paymentId: payment.metadata.paymentId,
      providerPaymentId: payment.id,
      status:
        payment.status === 'succeeded'
          ? 'succeeded'
          : payment.status === 'canceled'
            ? 'failed'
            : 'pending',
      amount: parseDecimalAmount(payment.amount.value),
      currency: payment.amount.currency,
      ...(payment.payment_method?.saved ? { paymentMethodId: payment.payment_method.id } : {}),
    };
  }
  private async create(input: CheckoutIntent, recurring: boolean): Promise<CheckoutResult> {
    const intent = checkoutIntentSchema.parse(input);
    if (!this.supportsCurrency(intent.currency)) throw new PaymentProviderError('unsupported');
    if (recurring && !intent.paymentMethodId) throw new PaymentProviderError('validation');
    const receipt = this.receipt?.(intent);
    const payment = paymentSchema.parse(
      await this.request(
        'payments',
        'POST',
        {
          amount: { value: decimalAmount(intent.amount), currency: intent.currency },
          capture: true,
          description: intent.description,
          metadata: { paymentId: String(intent.paymentId) },
          ...(recurring
            ? { payment_method_id: intent.paymentMethodId }
            : {
                confirmation: { type: 'redirect', return_url: intent.returnUrl },
                save_payment_method: intent.recurring,
              }),
          ...(receipt ? { receipt } : {}),
        },
        intent.idempotencyKey,
      ),
    );
    const event = this.normalize(payment, `payment.${payment.status}:${payment.id}`);
    return {
      providerPaymentId: payment.id,
      checkoutUrl: payment.confirmation?.confirmation_url ?? intent.returnUrl,
      ...(event.paymentMethodId ? { paymentMethodId: event.paymentMethodId } : {}),
      ...(recurring || event.status !== 'pending' ? { event } : {}),
    };
  }
  createCheckout(intent: CheckoutIntent) {
    return this.create(intent, false);
  }
  createSubscription(intent: CheckoutIntent) {
    return this.create(intent, true);
  }
  async cancelSubscription(_providerSubscriptionId: string, _idempotencyKey: string) {
    // YooKassa saves a payment method; the portal owns the recurring schedule.
  }
  async refund(intent: RefundIntent): Promise<RefundResult> {
    objectId.parse(intent.providerPaymentId);
    const refund = refundSchema.parse(
      await this.request(
        'refunds',
        'POST',
        {
          payment_id: intent.providerPaymentId,
          amount: { value: decimalAmount(intent.amount), currency: intent.currency },
        },
        intent.idempotencyKey,
      ),
    );
    return {
      providerRefundId: refund.id,
      status: refund.status === 'succeeded' ? 'succeeded' : 'pending',
    };
  }
  async parseWebhook(request: Request): Promise<NormalizedPaymentEvent> {
    const notification = z
      .object({
        type: z.literal('notification'),
        event: z.enum([
          'payment.succeeded',
          'payment.canceled',
          'payment.waiting_for_capture',
          'refund.succeeded',
        ]),
        object: z.object({ id: objectId }),
      })
      .safeParse(parseJson(await webhookBody(request)));
    if (!notification.success) throw new PaymentProviderError('unsupported');
    const { event, object } = notification.data;
    if (event === 'refund.succeeded') {
      const refund = refundSchema.parse(await this.request(`refunds/${object.id}`));
      if (refund.id !== object.id || refund.status !== 'succeeded')
        throw new PaymentProviderError('verification');
      const payment = paymentSchema.parse(await this.request(`payments/${refund.payment_id}`));
      if (
        refund.amount.value !== payment.amount.value ||
        refund.amount.currency !== payment.amount.currency
      )
        throw new PaymentProviderError('unsupported');
      return { ...this.normalize(payment, `${event}:${object.id}`), status: 'refunded' };
    }
    // An authenticated API lookup verifies the source without trusting proxy-provided IP headers.
    const payment = paymentSchema.parse(await this.request(`payments/${object.id}`));
    if (payment.id !== object.id || `payment.${payment.status}` !== event)
      throw new PaymentProviderError('verification');
    return this.normalize(payment, `${event}:${object.id}`);
  }
}
