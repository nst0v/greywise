import { z } from 'zod';

import { currencies, locales } from '@/i18n/config';

export const checkoutSchema = z
  .object({
    kind: z.enum(['subscription', 'course', 'order']),
    productId: z.number().int().positive(),
    interval: z.enum(['month', 'year']).default('month'),
    currency: z.enum(currencies).default('EUR'),
    locale: z.enum(locales).default('ru'),
    idempotencyKey: z.uuid(),
    promoCode: z.string().trim().min(1).max(64).optional(),
    tariffId: z.string().min(1).max(100).optional(),
    gift: z.boolean().default(false),
    upgrade: z.boolean().default(false),
  })
  .strict();
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export const paymentMetadataSchema = z.object({
  kind: z.enum(['subscription', 'course', 'order']),
  productId: z.number().int().positive(),
  interval: z.enum(['month', 'year']),
  title: z.string(),
  locale: z.enum(locales),
  baseAmount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  gift: z.boolean(),
  entitlementApplied: z.boolean().optional(),
  promoId: z.number().int().positive().optional(),
  promoReleased: z.boolean().optional(),
  tariffId: z.string().optional(),
  upgradeFrom: z.number().int().positive().optional(),
  periodStart: z.iso.datetime().optional(),
  billingDue: z.iso.datetime().optional(),
  periodEnd: z.iso.datetime().optional(),
});
export type PaymentMetadata = z.infer<typeof paymentMetadataSchema>;
export const subscriptionInput = z.object({ subscriptionId: z.number().int().positive() }).strict();
export class PaymentError extends Error {
  constructor(
    public readonly code:
      'validation' | 'missing' | 'conflict' | 'unavailable' | 'promo' | 'disabled',
    public readonly status = 400,
  ) {
    super(code);
  }
}
