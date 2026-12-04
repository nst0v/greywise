import { z } from 'zod';

import { currencies, locales } from '@/i18n/config';

export const cartTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{32,128}$/u);
export const cartChangeSchema = z
  .object({
    productId: z.number().int().positive(),
    sku: z.string().min(1).max(100),
    qty: z.number().int().min(0).max(99),
    operation: z.enum(['add', 'set']).default('set'),
    currency: z.enum(currencies),
    locale: z.enum(locales).default('ru'),
  })
  .strict();
export const addressSchema = z
  .object({
    country: z.enum(['RU', 'UA', 'DE', 'PL', 'OTHER']),
    city: z.string().trim().min(2).max(100),
    street: z.string().trim().min(3).max(200),
    postalCode: z.string().trim().min(2).max(12),
  })
  .strict()
  .superRefine((address, context) => {
    const patterns = {
      RU: /^\d{6}$/u,
      UA: /^\d{5}$/u,
      DE: /^\d{5}$/u,
      PL: /^\d{2}-\d{3}$/u,
      OTHER: /^[\p{L}\p{N} -]{2,12}$/u,
    };
    if (!patterns[address.country].test(address.postalCode))
      context.addIssue({ code: 'custom', path: ['postalCode'], message: 'validation' });
  });
export const shopCheckoutSchema = z
  .object({
    currency: z.enum(currencies),
    locale: z.enum(locales).default('ru'),
    idempotencyKey: z.uuid(),
    contact: z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z.email().max(254),
        phone: z
          .string()
          .trim()
          .regex(/^\+?[\d ()-]{7,24}$/u)
          .optional(),
      })
      .strict(),
    shippingMethod: z.enum(['pickup', 'cdek', 'russianPost', 'novaPoshta']),
    address: addressSchema.optional(),
    promoCode: z.string().trim().min(1).max(64).optional(),
    consent: z.literal(true),
    acceptPriceChanges: z.boolean().default(false),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.shippingMethod !== 'pickup' && !input.address)
      context.addIssue({ code: 'custom', path: ['address'], message: 'validation' });
  });
export class ShopError extends Error {
  constructor(
    public readonly code:
      | 'validation'
      | 'missing'
      | 'currencyLocked'
      | 'quantity'
      | 'stock'
      | 'drop'
      | 'priceChanged'
      | 'shipping'
      | 'conflict'
      | 'disabled',
    public readonly status = 400,
  ) {
    super(code);
  }
}
