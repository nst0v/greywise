import { PaymentProviderError } from '../types';

import type {
  CheckoutIntent,
  CheckoutResult,
  PaymentProvider,
  RefundIntent,
  RefundResult,
} from '../types';

export class GenericUaProvider implements PaymentProvider {
  readonly name = 'genericUa';
  constructor(
    readonly merchantId?: string,
    readonly apiKey?: string,
  ) {}
  supportsCurrency(currency: string) {
    return currency === 'UAH';
  }
  async createCheckout(_intent: CheckoutIntent): Promise<CheckoutResult> {
    throw new PaymentProviderError('configuration');
  }
  async createSubscription(_intent: CheckoutIntent): Promise<CheckoutResult> {
    throw new PaymentProviderError('configuration');
  }
  async cancelSubscription(
    _providerSubscriptionId: string,
    _idempotencyKey: string,
  ): Promise<void> {
    throw new PaymentProviderError('configuration');
  }
  async refund(_intent: RefundIntent): Promise<RefundResult> {
    throw new PaymentProviderError('configuration');
  }
  async parseWebhook(_request: Request): Promise<never> {
    throw new PaymentProviderError('configuration');
  }
}
