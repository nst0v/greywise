import { z } from 'zod';

import { currencies } from '@/i18n/config';

export const providerNames = ['fake', 'yookassa', 'stripe', 'genericUa'] as const;
export type ProviderName = (typeof providerNames)[number];
export const minorAmount = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const checkoutIntentSchema = z.object({
  paymentId: z.number().int().positive(),
  idempotencyKey: z.string().min(1).max(64),
  amount: minorAmount,
  currency: z.enum(currencies),
  description: z.string().min(1).max(128),
  returnUrl: z.url(),
  customerEmail: z.email(),
  recurring: z.boolean(),
  paymentMethodId: z.string().min(1).optional(),
});
export type CheckoutIntent = z.infer<typeof checkoutIntentSchema>;
export const normalizedPaymentEventSchema = z.object({
  eventId: z.string().min(1).max(255),
  provider: z.enum(providerNames),
  paymentId: z.number().int().positive(),
  providerPaymentId: z.string().min(1),
  status: z.enum(['pending', 'succeeded', 'failed', 'refunded']),
  amount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  currency: z.enum(currencies),
  paymentMethodId: z.string().min(1).optional(),
});
export type NormalizedPaymentEvent = z.infer<typeof normalizedPaymentEventSchema>;
export type CheckoutResult = {
  providerPaymentId: string;
  checkoutUrl: string;
  paymentMethodId?: string;
  event?: NormalizedPaymentEvent;
};
export type RefundIntent = {
  paymentId: number;
  providerPaymentId: string;
  idempotencyKey: string;
  amount: number;
  currency: CheckoutIntent['currency'];
};
export type RefundResult = {
  providerRefundId: string;
  status: 'pending' | 'succeeded';
  event?: NormalizedPaymentEvent;
};
export interface PaymentProvider {
  readonly name: ProviderName;
  supportsCurrency(currency: string): boolean;
  createCheckout(intent: CheckoutIntent): Promise<CheckoutResult>;
  createSubscription(intent: CheckoutIntent): Promise<CheckoutResult>;
  cancelSubscription(providerSubscriptionId: string, idempotencyKey: string): Promise<void>;
  refund(intent: RefundIntent): Promise<RefundResult>;
  parseWebhook(request: Request): Promise<NormalizedPaymentEvent>;
}
export class PaymentProviderError extends Error {
  constructor(
    readonly code: 'configuration' | 'verification' | 'unavailable' | 'unsupported' | 'validation',
  ) {
    super(`Payment provider: ${code}`);
    this.name = 'PaymentProviderError';
  }
}
