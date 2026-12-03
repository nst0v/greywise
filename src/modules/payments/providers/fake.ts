import { checkoutIntentSchema, normalizedPaymentEventSchema, PaymentProviderError } from '../types';

import { equalSignature, hmac, parseJson, webhookBody } from './shared';

import type {
  CheckoutIntent,
  CheckoutResult,
  NormalizedPaymentEvent,
  PaymentProvider,
  RefundIntent,
  RefundResult,
} from '../types';

export class FakeProvider implements PaymentProvider {
  readonly name = 'fake';
  constructor(private readonly secret: string) {}

  supportsCurrency(currency: string) {
    return ['EUR', 'RUB', 'UAH'].includes(currency);
  }
  async createCheckout(input: CheckoutIntent): Promise<CheckoutResult> {
    const intent = checkoutIntentSchema.parse(input);
    const returnUrl = new URL(intent.returnUrl);
    const locale = returnUrl.pathname.split('/')[1] === 'uk' ? 'uk' : 'ru';
    return {
      providerPaymentId: `fake_${intent.paymentId}`,
      checkoutUrl: new URL(`/${locale}/checkout/fake/${intent.paymentId}`, returnUrl).toString(),
    };
  }
  async createSubscription(input: CheckoutIntent): Promise<CheckoutResult> {
    const intent = checkoutIntentSchema.parse(input);
    if (!intent.paymentMethodId?.startsWith('fake_method_'))
      throw new PaymentProviderError('validation');
    const result = await this.createCheckout(intent);
    return {
      ...result,
      checkoutUrl: intent.returnUrl,
      event: {
        eventId: `renewal_${intent.idempotencyKey}`,
        provider: this.name,
        paymentId: intent.paymentId,
        providerPaymentId: result.providerPaymentId,
        amount: intent.amount,
        currency: intent.currency,
        status: 'succeeded',
        paymentMethodId: intent.paymentMethodId,
      },
    };
  }
  async cancelSubscription(_providerSubscriptionId: string, _idempotencyKey: string) {
    // Recurrence belongs to the portal's subscription state machine.
  }
  async refund(intent: RefundIntent): Promise<RefundResult> {
    checkoutIntentSchema
      .pick({ paymentId: true, idempotencyKey: true, amount: true, currency: true })
      .parse(intent);
    return {
      providerRefundId: `fake_refund_${intent.idempotencyKey}`,
      status: 'succeeded',
      event: {
        eventId: `refund_${intent.idempotencyKey}`,
        provider: this.name,
        paymentId: intent.paymentId,
        providerPaymentId: intent.providerPaymentId,
        status: 'refunded',
        amount: intent.amount,
        currency: intent.currency,
      },
    };
  }
  signWebhook(event: NormalizedPaymentEvent, now = Date.now()) {
    const body = JSON.stringify(normalizedPaymentEventSchema.parse(event));
    const timestamp = String(Math.floor(now / 1000));
    return {
      body,
      headers: {
        'content-type': 'application/json',
        'x-greywiese-timestamp': timestamp,
        'x-greywiese-signature': hmac(this.secret, `fake.${timestamp}.${body}`),
      },
    };
  }
  async parseWebhook(request: Request): Promise<NormalizedPaymentEvent> {
    const body = await webhookBody(request);
    const timestamp = request.headers.get('x-greywiese-timestamp') ?? '';
    const signature = request.headers.get('x-greywiese-signature') ?? '';
    if (
      !/^\d+$/u.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp) * 1000) > 300_000 ||
      !equalSignature(signature, hmac(this.secret, `fake.${timestamp}.${body}`))
    )
      throw new PaymentProviderError('verification');
    const parsed = normalizedPaymentEventSchema.safeParse(parseJson(body));
    if (!parsed.success || parsed.data.provider !== this.name)
      throw new PaymentProviderError('validation');
    return parsed.data;
  }
}
