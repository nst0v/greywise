import { env } from '@/lib/env';

import { FakeProvider } from './providers/fake';
import { GenericUaProvider } from './providers/generic-ua';
import { decimalAmount } from './providers/shared';
import { StripeProvider } from './providers/stripe';
import { YooKassaProvider } from './providers/yookassa';
import { PaymentProviderError } from './types';

import type { PaymentProvider, ProviderName } from './types';
import type { Currency } from '@/i18n/config';
import type { Environment } from '@/lib/env.schema';

export class PaymentManager {
  private readonly providers: Record<ProviderName, PaymentProvider>;
  constructor(private readonly config: Environment = env) {
    this.providers = {
      fake: new FakeProvider(config.PAYLOAD_SECRET),
      yookassa: new YooKassaProvider(
        config.YOOKASSA_SHOP_ID ?? '',
        config.YOOKASSA_SECRET_KEY ?? '',
        config.PAYMENTS_MODE === 'test',
        (intent) =>
          config.YOOKASSA_VAT_CODE
            ? {
                customer: { email: intent.customerEmail },
                items: [
                  {
                    description: intent.description,
                    quantity: '1.00',
                    amount: { value: decimalAmount(intent.amount), currency: 'RUB' },
                    vat_code: config.YOOKASSA_VAT_CODE,
                    payment_mode: 'full_payment',
                    payment_subject: 'service',
                  },
                ],
                ...(config.YOOKASSA_TAX_SYSTEM_CODE
                  ? { tax_system_code: config.YOOKASSA_TAX_SYSTEM_CODE }
                  : {}),
              }
            : undefined,
      ),
      stripe: new StripeProvider(
        config.STRIPE_SECRET_KEY ?? '',
        config.STRIPE_WEBHOOK_SECRET ?? '',
        config.PAYMENTS_MODE === 'test',
      ),
      genericUa: new GenericUaProvider(config.GENERIC_UA_MERCHANT_ID, config.GENERIC_UA_API_KEY),
    };
  }
  forCurrency(currency: Currency): PaymentProvider {
    const name =
      this.config.PAYMENTS_DEFAULT_PROVIDER === 'fake'
        ? 'fake'
        : (
            {
              EUR: this.config.PAYMENTS_EUR_PROVIDER,
              RUB: this.config.PAYMENTS_RUB_PROVIDER,
              UAH: this.config.PAYMENTS_UAH_PROVIDER,
            } as const
          )[currency];
    const provider = this.get(name);
    if (!provider.supportsCurrency(currency)) throw new PaymentProviderError('unsupported');
    return provider;
  }
  get(name: ProviderName): PaymentProvider {
    if (name === 'fake' && this.config.PAYMENTS_MODE !== 'test')
      throw new PaymentProviderError('configuration');
    return this.providers[name];
  }
}
export const paymentManager = new PaymentManager();
